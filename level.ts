import { VIEW_W, VIEW_H, PERKS, WEAPONS } from "./constants";
import type { EngineCallbacks, GameConfig } from "./types";
import { InputManager } from "./input";
import { generateLevel, type LevelData } from "./level";
import { Player, Bot, Bullet, Particle, Grenade, Pickup, type World } from "./entities";
import { drawBackground, drawHazard, drawJumpPad, drawPlatform, drawWorldDecoration, px } from "./sprites";
import { drawDuck, drawFox } from "./sprites";
import { SoundManager } from "./sound";
import type { WeaponId } from "./types";
import Peer, { type DataConnection } from "peerjs";

const MAX_WAVES = 8;

interface RemotePlayer {
  id: string;
  name: string;
  x: number;
  y: number;
  facing: 1 | -1;
  aim: number;
  state: "idle" | "run" | "jump" | "fall" | "dash" | "slide" | "slam";
  fox: boolean;
  updated: number;
}

export class GameEngine implements World {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  input: InputManager;
  callbacks: EngineCallbacks;
  config: GameConfig;
  sound = new SoundManager();

  level!: LevelData;
  player!: Player;
  bots: Bot[] = [];
  bullets: Bullet[] = [];
  particles: Particle[] = [];
  grenades: Grenade[] = [];
  pickups: Pickup[] = [];

  time = 0;
  running = false;
  paused = false;
  gameOver = false;
  won = false;

  // camera
  camX = 0;
  camY = 0;
  shakeAmt = 0;

  // waves
  wave = 0;
  waveActive = false;
  waveDelay = 0;
  botsToSpawn = 0;
  spawnTimer = 0;

  private rafId = 0;
  private lastTime = 0;
  private acc = 0;
  private readonly STEP = 1000 / 60;

  // floating texts
  private floats: { x: number; y: number; text: string; life: number; color: string }[] = [];

  // perks
  selectedPerks: string[] = [];
  perkChoices: { id: string; label: string; desc: string }[] = [];
  selectingPerk = false;
  remotePlayers = new Map<string, RemotePlayer>();
  private network: BroadcastChannel | null = null;
  private networkId = Math.random().toString(36).slice(2);
  private peer: Peer | null = null;
  private peerConnections: DataConnection[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    config: GameConfig,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    this.canvas.width = VIEW_W;
    this.canvas.height = VIEW_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
    this.config = config;
    this.callbacks = callbacks;
    this.input = new InputManager(canvas);
  }

  init() {
    const roomSeed = this.config.roomId
      ? [...this.config.roomId].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) | 0, 17)
      : Date.now() & 0xffff;
    this.level = generateLevel(this.config.map, roomSeed);
    this.player = new Player(
      this.level.playerSpawn.x,
      this.level.playerSpawn.y,
      "pistol",
      this.config.enemyMode === "foxes"
    );
    this.bots = [];
    this.bullets = [];
    this.particles = [];
    this.grenades = [];
    this.pickups = [];
    this.floats = [];
    this.time = 0;
    this.wave = 0;
    this.waveActive = false;
    this.waveDelay = 60;
    this.gameOver = false;
    this.won = false;
    this.camX = 0;
    this.camY = 0;
    this.shakeAmt = 0;
    this.selectedPerks = [];
    this.perkChoices = [];
    this.selectingPerk = false;
    this.callbacks.onHealth(this.player.hp, this.player.maxHp);
    this.callbacks.onAmmo(this.player.ammo, this.player.magSize, false, 1);
    this.callbacks.onScore(0);
    this.callbacks.onWave(0, MAX_WAVES);
    this.callbacks.onBots(0, 0);
    this.callbacks.onCombo(0);
    this.callbacks.onMap(this.level.name);
    this.callbacks.onWeapon(this.player.weaponKey as WeaponId);
    this.callbacks.onPerkChoices([]);
  }

  start() {
    this.init();
    this.input.attach();
    this.sound.resume();
    this.connectNetwork();
    this.running = true;
    this.lastTime = performance.now();
    this.acc = 0;
    this.loop(this.lastTime);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    this.input.detach();
    this.sendNetworkData({ type: "leave", id: this.networkId });
    this.network?.close();
    this.network = null;
    for (const connection of this.peerConnections) connection.close();
    this.peerConnections = [];
    this.peer?.destroy();
    this.peer = null;
  }

  setPaused(p: boolean) {
    this.paused = p;
    if (!p) {
      this.lastTime = performance.now();
      this.acc = 0;
    }
  }

  restart() {
    this.init();
    this.setPaused(false);
  }

  private loop = (now: number) => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.loop);
    let dt = now - this.lastTime;
    this.lastTime = now;
    if (dt > 100) dt = 100;
    if (!this.paused && !this.gameOver) {
      this.acc += dt;
      let steps = 0;
      while (this.acc >= this.STEP && steps < 5 && !this.paused) {
        this.update();
        this.acc -= this.STEP;
        steps++;
      }
    }
    this.render();
  };

  // ---- World interface ----
  spawnBullet(b: Bullet) {
    this.bullets.push(b);
  }
  spawnParticle(p: Particle) {
    this.particles.push(p);
  }
  spawnGrenade(g: Grenade) {
    this.grenades.push(g);
  }
  spawnPickup(p: Pickup) {
    this.pickups.push(p);
  }
  spawnParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    opts?: { speed?: number; life?: number; size?: number; gravity?: number }
  ) {
    const speed = opts?.speed ?? 2;
    const life = opts?.life ?? 20;
    const size = opts?.size ?? 2;
    const gravity = opts?.gravity ?? 0.15;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = Math.random() * speed;
      this.particles.push(
        new Particle(
          x,
          y,
          Math.cos(a) * s,
          Math.sin(a) * s - 1,
          color,
          life + Math.random() * 10,
          size + Math.floor(Math.random() * 2),
          gravity
        )
      );
    }
  }
  shake(amount: number) {
    this.shakeAmt = Math.max(this.shakeAmt, amount);
  }

  // ---- Update ----
  private update() {
    this.time++;
    this.input.update();

    // aim
    const worldMouseX = this.input.state.mouseX + this.camX;
    const worldMouseY = this.input.state.mouseY + this.camY;
    const aimAngle = Math.atan2(
      worldMouseY - this.player.cy,
      worldMouseX - this.player.cx
    );

    this.player.update(this.input.state, aimAngle, this);

    // reload key
    if (this.input.keys["KeyR"]) {
      this.player.startReload();
    }

    for (const b of this.bots) b.update(this);
    for (const bu of this.bullets) bu.update(this);
    for (const grenade of this.grenades) grenade.update(this);
    for (const pickup of this.pickups) pickup.update(this);
    for (const p of this.particles) p.update();
    this.updateWeaponSpawns();
    this.updateNetwork();

    // floating texts
    for (const f of this.floats) {
      f.y -= 0.6;
      f.life--;
    }

    // cleanup
    this.bullets = this.bullets.filter((b) => !b.dead);
    this.grenades = this.grenades.filter((g) => !g.dead);
    this.pickups = this.pickups.filter((p) => !p.dead);
    this.particles = this.particles.filter((p) => !p.dead);
    this.floats = this.floats.filter((f) => f.life > 0);

    // combo display
    if (this.player.combo >= 2 && this.time % 6 === 0) {
      // handled by callback below
    }

    // wave management
    this.updateWaves();

    // camera
    this.updateCamera();

    // callbacks
    this.callbacks.onHealth(this.player.hp, this.player.maxHp);
    this.callbacks.onAmmo(
      this.player.ammo,
      this.player.magSize,
      this.player.reloading,
      this.player.reloading
        ? 1 - this.player.reloadTimer / (this.player.weapon.reloadTime * this.player.reloadMult)
        : 1
    );
    this.callbacks.onScore(this.player.score);
    this.callbacks.onCombo(this.player.combo);
    this.callbacks.onWeapon(this.player.weaponKey as WeaponId);
    const aliveBots = this.bots.filter((b) => !b.dead).length;
    this.callbacks.onBots(aliveBots, this.bots.length);

    // death
    if (this.player.hp <= 0 && !this.gameOver) {
      this.gameOver = true;
      this.won = false;
      this.sound.gameOver();
      this.callbacks.onGameOver(false, this.player.score, this.wave);
    }

    this.input.endFrame();
  }

  private connectNetwork() {
    if (!this.config.online || !this.config.roomId) return;
    if ("BroadcastChannel" in window) {
      this.network = new BroadcastChannel(`wildtails-${this.config.roomId}`);
      this.network.onmessage = (event: MessageEvent) => this.receiveNetworkData(event.data);
    }

    // PeerJS uses WebRTC with the public PeerJS signaling cloud, so room codes
    // also work between different browsers and devices when NAT permits it.
    const hostId = `wildtails-${this.config.roomId.toLowerCase()}`;
    this.peer = this.config.isHost ? new Peer(hostId) : new Peer();
    this.peer.on("connection", (connection) => this.attachPeerConnection(connection));
    if (!this.config.isHost) {
      this.peer.on("open", () => this.attachPeerConnection(this.peer!.connect(hostId, { reliable: true })));
    }
    this.peer.on("error", () => {
      // Same-browser BroadcastChannel remains available if WebRTC signaling fails.
    });
  }

  private attachPeerConnection(connection: DataConnection) {
    if (this.peerConnections.some((item) => item.peer === connection.peer)) return;
    this.peerConnections.push(connection);
    connection.on("data", (data) => {
      this.receiveNetworkData(data);
      if (this.config.isHost) {
        for (const other of this.peerConnections) {
          if (other !== connection && other.open) other.send(data);
        }
      }
    });
    connection.on("close", () => {
      this.peerConnections = this.peerConnections.filter((item) => item !== connection);
    });
  }

  private receiveNetworkData(raw: unknown) {
    const data = raw as RemotePlayer & { type: string };
    if (!data || data.id === this.networkId) return;
    if (data.type === "leave") this.remotePlayers.delete(data.id);
    else if (data.type === "player") this.remotePlayers.set(data.id, { ...data, updated: performance.now() });
  }

  private sendNetworkData(data: object) {
    this.network?.postMessage(data);
    for (const connection of this.peerConnections) if (connection.open) connection.send(data);
  }

  private updateNetwork() {
    if (!this.network && !this.peer) return;
    if (this.time % 3 === 0) {
      this.sendNetworkData({
        type: "player",
        id: this.networkId,
        name: this.config.playerName,
        x: this.player.cx,
        y: this.player.cy,
        facing: this.player.facing,
        aim: this.player.aimAngle,
        state: this.player.state,
        fox: this.player.isFox,
      });
    }
    const now = performance.now();
    for (const [id, player] of this.remotePlayers) {
      if (now - player.updated > 2500) this.remotePlayers.delete(id);
    }
  }

  private updateWeaponSpawns() {
    const weaponPool: WeaponId[] = ["smg", "shotgun", "rifle", "burst", "sniper", "launcher"];
    for (const spawn of this.level.weaponSpawns) {
      if (!spawn.active) {
        spawn.respawn--;
        if (spawn.respawn <= 0) {
          spawn.weapon = weaponPool[Math.floor(Math.random() * weaponPool.length)];
          spawn.active = true;
        }
        continue;
      }
      const closeX = Math.abs(this.player.cx - spawn.x) < 20;
      const closeY = Math.abs(this.player.cy - spawn.y) < 25;
      if (!closeX || !closeY) continue;
      this.player.setWeapon(spawn.weapon);
      spawn.active = false;
      spawn.respawn = 720;
      this.sound.pickup();
      this.spawnParticles(spawn.x, spawn.y, 16, WEAPONS[spawn.weapon].bulletColor, {
        speed: 3,
        life: 22,
        size: 2,
        gravity: 0,
      });
      this.floats.push({
        x: this.player.cx,
        y: this.player.y - 24,
        text: WEAPONS[spawn.weapon].name.toUpperCase(),
        life: 75,
        color: WEAPONS[spawn.weapon].bulletColor,
      });
    }
  }

  private updateWaves() {
    if (this.gameOver) return;
    if (!this.waveActive) {
      if (this.waveDelay > 0) {
        this.waveDelay--;
        return;
      }
      // start next wave
      this.wave++;
      if (this.wave > MAX_WAVES) {
        this.gameOver = true;
        this.won = true;
        this.sound.victory();
        this.callbacks.onGameOver(true, this.player.score, this.wave - 1);
        return;
      }
      this.waveActive = true;
      const baseCount = 3 + this.wave;
      this.botsToSpawn = baseCount;
      this.spawnTimer = 0;
      this.callbacks.onWave(this.wave, MAX_WAVES);
      this.sound.waveStart();
      // wave start text
      this.floats.push({
        x: this.player.cx,
        y: this.player.y - 30,
        text: `WAVE ${this.wave}`,
        life: 90,
        color: "#fde047",
      });
    } else {
      // spawn bots gradually
      if (this.botsToSpawn > 0) {
        this.spawnTimer--;
        if (this.spawnTimer <= 0) {
          this.spawnBot();
          this.botsToSpawn--;
          this.spawnTimer = 40 + Math.random() * 30;
        }
      }
      // wave complete when all spawned and all dead
      const aliveBots = this.bots.filter((b) => !b.dead).length;
      if (this.botsToSpawn === 0 && aliveBots === 0) {
        if (this.wave >= MAX_WAVES) {
          this.gameOver = true;
          this.won = true;
          this.sound.victory();
          this.callbacks.onGameOver(true, this.player.score, this.wave);
          return;
        }
        this.waveActive = false;
        this.waveDelay = 75;
        // clear dead bots
        this.bots = this.bots.filter((b) => !b.dead);
        // bonus
        this.player.score += 50 * this.wave;
        this.floats.push({
          x: this.player.cx,
          y: this.player.y - 30,
          text: `WAVE CLEAR +${50 * this.wave}`,
          life: 90,
          color: "#4ade80",
        });
        this.player.resetRoundPerk();
        this.offerPerks();
      }
    }
  }

  private spawnBot() {
    // pick spawn point away from player
    const candidates = this.level.spawnPoints.filter((s) => {
      const d = Math.hypot(s.x - this.player.cx, s.y - this.player.cy);
      return d > 280;
    });
    const pool = candidates.length > 0 ? candidates : this.level.spawnPoints;
    const sp = pool[Math.floor(Math.random() * pool.length)];
    let kind: "grunt" | "jumper" | "heavy" | "fox" = "grunt";
    const r = Math.random();
    if (this.config.enemyMode === "foxes") kind = "fox";
    else if (this.config.enemyMode === "mixed" && r < 0.4) kind = "fox";
    else if (this.wave >= 3 && r < 0.55) kind = "heavy";
    else if (this.wave >= 2 && r < 0.75) kind = "jumper";
    const bot = new Bot(sp.x, sp.y, kind, this.config.difficulty);
    this.bots.push(bot);
    // spawn effect
    this.spawnParticles(sp.x, sp.y, 10, "#f87171", {
      speed: 3,
      life: 20,
      size: 2,
      gravity: 0.1,
    });
  }

  private updateCamera() {
    const targetX = this.player.cx - VIEW_W / 2;
    const targetY = this.player.cy - VIEW_H / 2;
    // look-ahead toward aim
    const lookX = Math.cos(this.player.aimAngle) * 60;
    const lookY = Math.sin(this.player.aimAngle) * 30;
    const desiredX = targetX + lookX;
    const desiredY = targetY + lookY;
    this.camX += (desiredX - this.camX) * 0.12;
    this.camY += (desiredY - this.camY) * 0.12;
    // clamp
    this.camX = Math.max(0, Math.min(this.level.width - VIEW_W, this.camX));
    this.camY = Math.max(0, Math.min(this.level.height - VIEW_H, this.camY));
    // shake decay
    if (this.shakeAmt > 0) {
      this.shakeAmt *= 0.85;
      if (this.shakeAmt < 0.2) this.shakeAmt = 0;
    }
  }

  // ---- Render ----
  private render() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    // background (screen space, parallax handled inside)
    drawBackground(ctx, this.camX, this.camY, VIEW_W, VIEW_H, this.time, this.level.id);

    // camera transform
    let sx = 0;
    let sy = 0;
    if (this.shakeAmt > 0) {
      sx = (Math.random() - 0.5) * this.shakeAmt;
      sy = (Math.random() - 0.5) * this.shakeAmt;
    }
    ctx.save();
    ctx.translate(-Math.round(this.camX) + sx, -Math.round(this.camY) + sy);

    for (const decoration of this.level.decorations) {
      if (decoration.x + decoration.w < this.camX - 160 || decoration.x > this.camX + VIEW_W + 160) continue;
      drawWorldDecoration(ctx, decoration, this.time);
    }

    // platforms
    for (const p of this.level.platforms) {
      // cull offscreen
      if (
        p.x + p.w < this.camX - 20 ||
        p.x > this.camX + VIEW_W + 20 ||
        p.y + p.h < this.camY - 20 ||
        p.y > this.camY + VIEW_H + 20
      )
        continue;
      drawPlatform(ctx, p.x, p.y, p.w, p.h, p.type, this.level.id);
    }

    for (const hazard of this.level.hazards) drawHazard(ctx, hazard, this.time, this.level.id);
    for (const pad of this.level.jumpPads) drawJumpPad(ctx, pad, this.time);

    // weapon spawns (pickup icons)
    for (const ws of this.level.weaponSpawns) {
      if (!ws.active) continue;
      const onScreen = ws.x > this.camX - 40 && ws.x < this.camX + VIEW_W + 40 && ws.y > this.camY - 20 && ws.y < this.camY + VIEW_H + 20;
      if (!onScreen) continue;
      const bob = Math.sin(this.time * 0.1 + ws.x) * 3;
      const color = WEAPONS[ws.weapon].bulletColor;
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(ws.x, ws.y + bob, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      px(ctx, ws.x - 10, ws.y - 8 + bob, 20, 11, "#111827");
      px(ctx, ws.x - 8, ws.y - 6 + bob, 16, 4, color);
      px(ctx, ws.x + 4, ws.y - 3 + bob, 9, 3, "#4b5563");
      px(ctx, ws.x - 3, ws.y + 1 + bob, 4, 6, "#1f2937");
      ctx.font = "bold 7px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(WEAPONS[ws.weapon].name.toUpperCase(), ws.x, ws.y - 14 + bob);
    }

    // particles (behind entities for some)
    for (const p of this.particles) p.draw(ctx);
    for (const pickup of this.pickups) pickup.draw(ctx, this.time);

    // bots
    for (const b of this.bots) b.draw(ctx);

    // player
    this.player.draw(ctx);

    for (const remote of this.remotePlayers.values()) {
      const drawCharacter = remote.fox ? drawFox : drawDuck;
      drawCharacter(ctx, remote.x, remote.y, {
        facing: remote.facing,
        aimAngle: remote.aim,
        walkPhase: this.time * 0.05,
        state: remote.state,
        body: remote.fox ? "#fb923c" : "#60a5fa",
        bodyDark: remote.fox ? "#c2410c" : "#2563eb",
        belly: remote.fox ? "#fff7ed" : "#dbeafe",
        beak: "#fbbf24",
        beakDark: "#d97706",
        alpha: 0.9,
      });
      ctx.font = "bold 7px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#86efac";
      ctx.fillText(remote.name, remote.x, remote.y - 24);
    }

    // bullets
    for (const b of this.bullets) b.draw(ctx);
    for (const grenade of this.grenades) grenade.draw(ctx);

    // floating texts
    ctx.textAlign = "center";
    ctx.font = "bold 10px monospace";
    for (const f of this.floats) {
      const a = Math.min(1, f.life / 30);
      ctx.globalAlpha = a;
      ctx.fillStyle = "#000000";
      ctx.fillText(f.text, f.x + 1, f.y + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // crosshair (screen space)
    this.drawCrosshair(ctx);

    // damage / low-health vignette
    this.drawVignette(ctx);
  }

  private drawVignette(ctx: CanvasRenderingContext2D) {
    const p = this.player;
    let intensity = 0;
    // hit flash
    if (p.invuln > 24) intensity = Math.max(intensity, (p.invuln - 24) / 6);
    // low health pulse
    if (p.hp < p.maxHp * 0.33 && p.hp > 0) {
      const pulse = (Math.sin(this.time * 0.15) + 1) * 0.5;
      intensity = Math.max(intensity, 0.25 + pulse * 0.35);
    }
    if (intensity <= 0) return;
    const g = ctx.createRadialGradient(
      VIEW_W / 2,
      VIEW_H / 2,
      VIEW_H * 0.3,
      VIEW_W / 2,
      VIEW_H / 2,
      VIEW_H * 0.75
    );
    g.addColorStop(0, "rgba(220,38,38,0)");
    g.addColorStop(1, `rgba(220,38,38,${intensity})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  applyPerk(pick: typeof PERKS[0]) {
    const p = this.player;
    if (pick.id === "speed") {
      p.moveMult = 1.28;
      p.jumpMult = 1.18;
      this.floats.push({ x: p.cx, y: p.y - 50, text: "+QUICK FEET (Run/Jump Speed)", life: 90, color: "#4ade80" });
    } else if (pick.id === "shield") {
      p.maxHp = 140;
      p.hp = Math.min(p.maxHp, p.hp + 40);
      this.floats.push({ x: p.cx, y: p.y - 50, text: "+IRON HIDE (HP + Armor)", life: 90, color: "#3b82f6" });
    } else if (pick.id === "blast") {
      p.explosionMult = 1.55;
      this.floats.push({ x: p.cx, y: p.y - 50, text: "+FIRESTORM (Explosions)", life: 90, color: "#fb923c" });
    } else if (pick.id === "focus") {
      p.spreadMult = 0.45;
      p.bulletSpeedMult = 1.25;
      this.floats.push({ x: p.cx, y: p.y - 50, text: "+SHARP EYE (Aim/Burst)", life: 90, color: "#22d3ee" });
    } else if (pick.id === "haste") {
      p.reloadMult = 0.55;
      p.dashCooldownMult = 0.55;
      this.floats.push({ x: p.cx, y: p.y - 50, text: "+QUICK DRAW (Reload/Dash)", life: 90, color: "#f472b6" });
    } else if (pick.id === "fury") {
      p.damageMult = 1.38;
      this.floats.push({ x: p.cx, y: p.y - 50, text: "+WILD FURY (Dmg + Crit)", life: 90, color: "#f87171" });
    }
  }

  private offerPerks() {
    const shuffled = [...PERKS].sort(() => Math.random() - 0.5);
    this.perkChoices = shuffled.slice(0, 3).map(({ id, label, desc }) => ({ id, label, desc }));
    this.selectingPerk = true;
    this.callbacks.onPerkChoices(this.perkChoices);
    this.setPaused(true);
  }

  choosePerk(id: string) {
    if (!this.selectingPerk) return;
    const perk = PERKS.find((item) => item.id === id);
    if (!perk || !this.perkChoices.some((choice) => choice.id === id)) return;
    this.selectedPerks = [perk.label];
    this.applyPerk(perk);
    this.perkChoices = [];
    this.selectingPerk = false;
    this.callbacks.onPerkChoices([]);
    this.setPaused(false);
  }

  private drawCrosshair(ctx: CanvasRenderingContext2D) {
    const x = this.input.state.mouseX;
    const y = this.input.state.mouseY;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 9, y);
    ctx.lineTo(x - 3, y);
    ctx.moveTo(x + 3, y);
    ctx.lineTo(x + 9, y);
    ctx.moveTo(x, y - 9);
    ctx.lineTo(x, y - 3);
    ctx.moveTo(x, y + 3);
    ctx.lineTo(x, y + 9);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
