import {
  GRAVITY,
  MAX_FALL,
  MOVE_ACCEL,
  MOVE_FRICTION,
  AIR_FRICTION,
  MAX_RUN,
  JUMP_FORCE,
  DOUBLE_JUMP_FORCE,
  WALL_JUMP_FORCE_X,
  WALL_JUMP_FORCE_Y,
  WALL_SLIDE_SPEED,
  DASH_SPEED,
  DASH_DURATION,
  DASH_COOLDOWN,
  COYOTE_TIME,
  JUMP_BUFFER,
  PLAYER_W,
  PLAYER_H,
  PLAYER_MAX_HP,
  WEAPONS,
  PAL,
} from "./constants";
import type { InputState, GameConfig, WeaponId } from "./types";
import type { LevelData } from "./level";
import type { SoundManager } from "./sound";
import { drawDuck, drawFox, drawMuzzle, drawBullet, drawParticle, drawHealthBar, px } from "./sprites";

export interface World {
  level: LevelData;
  player: Player;
  bots: Bot[];
  bullets: Bullet[];
  particles: Particle[];
  grenades: Grenade[];
  pickups: Pickup[];
  sound: SoundManager;
  spawnBullet: (b: Bullet) => void;
  spawnParticle: (p: Particle) => void;
  spawnGrenade: (g: Grenade) => void;
  spawnPickup: (p: Pickup) => void;
  spawnParticles: (
    x: number,
    y: number,
    count: number,
    color: string,
    opts?: { speed?: number; life?: number; size?: number; gravity?: number }
  ) => void;
  shake: (amount: number) => void;
  time: number;
  config: GameConfig;
}

function aabb(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function applyExplosion(
  world: World,
  x: number,
  y: number,
  damage: number,
  radius: number,
  fromPlayer: boolean
) {
  world.sound.explosion();
  world.shake(Math.min(10, radius / 7));
  world.spawnParticles(x, y, 26, "#fb923c", {
    speed: 5,
    life: 28,
    size: 3,
    gravity: 0.08,
  });
  world.spawnParticles(x, y, 14, "#fef08a", {
    speed: 4,
    life: 18,
    size: 2,
    gravity: 0,
  });
  if (fromPlayer) {
    for (const bot of world.bots) {
      if (bot.dead) continue;
      const dist = Math.hypot(bot.cx - x, bot.cy - y);
      if (dist > radius) continue;
      const scale = Math.max(0.35, 1 - dist / radius);
      bot.takeDamage(Math.round(damage * scale), world);
      bot.vx += ((bot.cx - x) / Math.max(1, dist)) * 7;
      bot.vy -= 5 * scale;
    }
  } else {
    const player = world.player;
    const dist = Math.hypot(player.cx - x, player.cy - y);
    if (dist < radius) player.takeDamage(Math.round(damage * (1 - dist / radius)), world);
  }
}

// ---------------- Player ----------------
export class Player {
  x: number;
  y: number;
  w = PLAYER_W;
  h = PLAYER_H;
  vx = 0;
  vy = 0;
  facing: 1 | -1 = 1;
  hp = PLAYER_MAX_HP;
  maxHp = PLAYER_MAX_HP;
  onGround = false;
  jumpsLeft = 1;
  coyote = 0;
  jumpBuffer = 0;
  wallTouching = false;
  wallDir: 0 | 1 | -1 = 0;
  wallSliding = false;
  isDashing = false;
  dashTimer = 0;
  dashCooldown = 0;
  dashDir: 1 | -1 = 1;
  isSliding = false;
  slideTimer = 0;
  slideCooldown = 0;
  groundPounding = false;
  meleeCooldown = 0;
  meleeTimer = 0;
  grenadeCooldown = 0;
  invuln = 0;
  flash = 0;

  // weapon
  weaponKey: keyof typeof WEAPONS = "pistol";
  ammo: number;
  magSize: number;
  fireTimer = 0;
  reloading = false;
  reloadTimer = 0;
  recoilOffset = 0;
  burstLeft = 0;
  burstTimer = 0;

  // anim
  walkPhase = 0;
  state: "idle" | "run" | "jump" | "fall" | "dash" | "slide" | "slam" = "idle";
  aimAngle = 0;
  muzzleTimer = 0;

  // stats
  score = 0;
  combo = 0;
  comboTimer = 0;
  damageMult = 1;
  moveMult = 1;
  jumpMult = 1;
  reloadMult = 1;
  dashCooldownMult = 1;
  explosionMult = 1;
  spreadMult = 1;
  bulletSpeedMult = 1;
  isFox: boolean;

  constructor(x: number, y: number, weapon: WeaponId, isFox = false) {
    this.x = x;
    this.y = y;
    this.weaponKey = weapon;
    this.isFox = isFox;
    const w = WEAPONS[weapon];
    this.ammo = w.magSize;
    this.magSize = w.magSize;
  }

  get cx() {
    return this.x + this.w / 2;
  }
  get cy() {
    return this.y + this.h / 2;
  }

  get weapon() {
    return WEAPONS[this.weaponKey];
  }

  update(input: InputState, aimAngle: number, world: World) {
    this.aimAngle = aimAngle;
    this.facing = Math.cos(aimAngle) >= 0 ? 1 : -1;

    // timers
    if (this.invuln > 0) this.invuln--;
    if (this.flash > 0) this.flash--;
    if (this.fireTimer > 0) this.fireTimer--;
    if (this.burstTimer > 0) this.burstTimer--;
    if (this.slideCooldown > 0) this.slideCooldown--;
    if (this.meleeCooldown > 0) this.meleeCooldown--;
    if (this.meleeTimer > 0) this.meleeTimer--;
    if (this.grenadeCooldown > 0) this.grenadeCooldown--;
    if (this.muzzleTimer > 0) this.muzzleTimer--;
    if (this.recoilOffset > 0) this.recoilOffset *= 0.8;
    if (this.comboTimer > 0) {
      this.comboTimer--;
      if (this.comboTimer === 0) this.combo = 0;
    }

    // reload
    if (this.reloading) {
      this.reloadTimer--;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        this.ammo = this.magSize;
      }
    }

    // dash
    if (this.dashCooldown > 0) this.dashCooldown--;
    if (this.isDashing) {
      this.dashTimer--;
      this.vx = this.dashDir * DASH_SPEED;
      this.vy = 0;
      // dash trail particles
      if (world.time % 2 === 0) {
        world.spawnParticles(this.cx, this.cy, 2, "#67e8f9", {
          speed: 1,
          life: 12,
          size: 3,
          gravity: 0,
        });
      }
      if (this.dashTimer <= 0) {
        this.isDashing = false;
        this.vx *= 0.5;
      }
    } else if (this.isSliding) {
      this.slideTimer--;
      this.vx *= 0.97;
      if (!this.onGround || this.slideTimer <= 0 || Math.abs(this.vx) < 2) {
        this.isSliding = false;
      }
    } else {
      // horizontal movement
      if (input.left) this.vx -= MOVE_ACCEL * this.moveMult;
      if (input.right) this.vx += MOVE_ACCEL * this.moveMult;
      if (!input.left && !input.right) {
        this.vx *= this.onGround ? MOVE_FRICTION : AIR_FRICTION;
        if (Math.abs(this.vx) < 0.05) this.vx = 0;
      }
      this.vx = Math.max(-MAX_RUN * this.moveMult, Math.min(MAX_RUN * this.moveMult, this.vx));

      if (input.downPressed && this.onGround && Math.abs(this.vx) > 2.2 && this.slideCooldown <= 0) {
        this.isSliding = true;
        this.slideTimer = 22;
        this.slideCooldown = 30;
        this.vx = Math.sign(this.vx) * 7.2;
        world.sound.dash();
        world.spawnParticles(this.cx, this.y + this.h, 7, "#cbd5e1", {
          speed: 2.2,
          life: 16,
          size: 2,
          gravity: 0.1,
        });
      }

      // start dash
      if (input.dashPressed && this.dashCooldown <= 0) {
        this.isDashing = true;
        this.dashTimer = DASH_DURATION;
        this.dashCooldown = Math.round(DASH_COOLDOWN * this.dashCooldownMult);
        this.dashDir = input.left ? -1 : input.right ? 1 : this.facing;
        this.invuln = Math.max(this.invuln, DASH_DURATION + 2);
        world.sound.dash();
        world.shake(3);
      }
    }

    // Air slam turns height into an area attack on landing.
    if (input.downPressed && !this.onGround && !this.isDashing && !this.groundPounding) {
      this.groundPounding = true;
      this.isSliding = false;
      this.vx *= 0.35;
      this.vy = 14;
      world.spawnParticles(this.cx, this.cy, 6, "#fbbf24", {
        speed: 2,
        life: 14,
        size: 2,
        gravity: 0,
      });
    }

    // gravity
    if (!this.isDashing) {
      this.vy += GRAVITY;
      if (this.vy > MAX_FALL) this.vy = MAX_FALL;
    }

    // wall slide
    if (this.wallTouching && !this.onGround && this.vy > 0) {
      const holdingTowardWall =
        (this.wallDir === -1 && input.left) || (this.wallDir === 1 && input.right);
      if (holdingTowardWall) {
        this.vy = Math.min(this.vy, WALL_SLIDE_SPEED);
        this.wallSliding = true;
        if (world.time % 4 === 0) {
          world.spawnParticles(
            this.x + (this.wallDir === 1 ? this.w : 0),
            this.cy,
            1,
            "#94a3b8",
            { speed: 1, life: 10, size: 2, gravity: 0.1 }
          );
        }
      } else {
        this.wallSliding = false;
      }
    } else {
      this.wallSliding = false;
    }

    // jump (with coyote + buffer)
    if (input.jumpPressed) this.jumpBuffer = JUMP_BUFFER;
    if (this.jumpBuffer > 0) this.jumpBuffer--;
    if (this.onGround) this.coyote = COYOTE_TIME;
    else if (this.coyote > 0) this.coyote--;

    if (this.jumpBuffer > 0 && !this.isDashing) {
      if (this.coyote > 0) {
        this.vy = -JUMP_FORCE * this.jumpMult;
        this.onGround = false;
        this.coyote = 0;
        this.jumpBuffer = 0;
        this.jumpsLeft = 1;
        this.isSliding = false;
        this.groundPounding = false;
        world.sound.jump();
        world.spawnParticles(this.cx, this.y + this.h, 5, "#cbd5e1", {
          speed: 2,
          life: 14,
          size: 2,
          gravity: 0.1,
        });
      } else if (this.wallTouching && !this.onGround) {
        this.vy = -WALL_JUMP_FORCE_Y * this.jumpMult;
        this.vx = -this.wallDir * WALL_JUMP_FORCE_X;
        this.jumpsLeft = 1;
        this.jumpBuffer = 0;
        this.wallSliding = false;
        world.sound.wallJump();
        world.spawnParticles(this.cx, this.cy, 4, "#cbd5e1", {
          speed: 2,
          life: 12,
          size: 2,
          gravity: 0.05,
        });
      } else if (this.jumpsLeft > 0) {
        this.vy = -DOUBLE_JUMP_FORCE * this.jumpMult;
        this.jumpsLeft--;
        this.jumpBuffer = 0;
        world.sound.doubleJump();
        world.spawnParticles(this.cx, this.cy, 8, "#67e8f9", {
          speed: 2.5,
          life: 16,
          size: 2,
          gravity: 0,
        });
      }
    }
    // variable jump height
    if (!input.jump && this.vy < -3 && !this.isDashing) {
      this.vy *= 0.86;
    }

    // move + collide
    const wasGroundPounding = this.groundPounding;
    this.moveAndCollide(world.level);

    if (wasGroundPounding && this.onGround) {
      this.groundPounding = false;
      this.groundSlam(world);
    }
    this.handleMapFeatures(world);

    if (input.meleePressed && this.meleeCooldown <= 0) this.melee(world);
    if (input.grenadePressed && this.grenadeCooldown <= 0) this.throwGrenade(world);

    // shooting
    if (this.weapon.burstCount && input.shootPressed && this.fireTimer <= 0 && this.ammo > 0) {
      this.burstLeft = Math.min(this.weapon.burstCount, this.ammo);
      this.fireTimer = this.weapon.fireRate;
      this.burstTimer = 0;
    }
    if (this.burstLeft > 0 && this.burstTimer <= 0 && !this.reloading) {
      this.fire(world, true);
      this.burstLeft--;
      this.burstTimer = this.weapon.burstGap ?? 4;
    }
    const wantShoot = !this.weapon.burstCount && (this.weapon.auto ? input.shoot : input.shootPressed);
    if (
      wantShoot &&
      this.fireTimer <= 0 &&
      !this.reloading &&
      this.ammo > 0
    ) {
      this.fire(world);
    }
    if (this.ammo <= 0 && !this.reloading) {
      this.startReload();
    }

    // animation state
    if (this.isDashing) this.state = "dash";
    else if (this.groundPounding) this.state = "slam";
    else if (this.isSliding) this.state = "slide";
    else if (!this.onGround) this.state = this.vy < 0 ? "jump" : "fall";
    else if (Math.abs(this.vx) > 0.3) this.state = "run";
    else this.state = "idle";

    if (this.state === "run") {
      this.walkPhase = (this.walkPhase + Math.abs(this.vx) * 0.04) % 1;
    } else {
      this.walkPhase = 0;
    }

    // fell out of world (pit) - respawn with penalty
    if (this.y > world.level.height + 100) {
      this.hp = Math.max(0, this.hp - 30);
      this.flash = 8;
      this.invuln = 70;
      this.combo = 0;
      this.x = world.level.playerSpawn.x;
      this.y = world.level.playerSpawn.y;
      this.vx = 0;
      this.vy = 0;
      this.isDashing = false;
      world.shake(5);
      world.spawnParticles(this.cx, this.cy, 16, "#67e8f9", {
        speed: 3,
        life: 24,
        size: 3,
        gravity: 0.1,
      });
      if (this.hp <= 0) {
        world.spawnParticles(this.cx, this.cy, 20, "#ef4444", {
          speed: 4,
          life: 30,
          size: 3,
          gravity: 0.2,
        });
      }
    }
  }

  private moveAndCollide(level: LevelData) {
    this.wallTouching = false;
    this.wallDir = 0;

    // X axis
    this.x += this.vx;
    for (const p of level.platforms) {
      if (p.type === "platform") continue; // one-way: no horizontal collision
      if (aabb(this.x, this.y, this.w, this.h, p.x, p.y, p.w, p.h)) {
        if (this.vx > 0) {
          this.x = p.x - this.w;
          this.wallTouching = true;
          this.wallDir = 1;
        } else if (this.vx < 0) {
          this.x = p.x + p.w;
          this.wallTouching = true;
          this.wallDir = -1;
        }
        this.vx = 0;
      }
    }

    // Y axis
    const prevBottom = this.y + this.h;
    this.y += this.vy;
    this.onGround = false;
    for (const p of level.platforms) {
      if (!aabb(this.x, this.y, this.w, this.h, p.x, p.y, p.w, p.h)) continue;
      if (p.type === "platform") {
        // one-way: only land when falling and previously above
        if (this.vy > 0 && prevBottom <= p.y + 1) {
          this.y = p.y - this.h;
          this.vy = 0;
          this.onGround = true;
          this.jumpsLeft = 1;
        }
        continue;
      }
      if (this.vy > 0) {
        this.y = p.y - this.h;
        this.vy = 0;
        this.onGround = true;
        this.jumpsLeft = 1;
      } else if (this.vy < 0) {
        this.y = p.y + p.h;
        this.vy = 0;
      }
    }
  }

  private handleMapFeatures(world: World) {
    for (const pad of world.level.jumpPads) {
      const feetY = this.y + this.h;
      if (
        this.x + this.w > pad.x &&
        this.x < pad.x + pad.w &&
        feetY >= pad.y - 3 &&
        feetY <= pad.y + 10 &&
        this.vy >= 0
      ) {
        this.vy = -Math.max(32, pad.power * 1.8);
        this.onGround = false;
        this.jumpsLeft = 1;
        this.groundPounding = false;
        world.sound.doubleJump();
        world.spawnParticles(this.cx, pad.y, 12, "#22d3ee", {
          speed: 3,
          life: 20,
          size: 3,
          gravity: 0,
        });
      }
    }
    for (const h of world.level.hazards) {
      if (!aabb(this.x, this.y, this.w, this.h, h.x, h.y, h.w, h.h)) continue;
      this.takeDamage(h.type === "lava" ? 24 : 18, world);
      this.vy = -8;
      this.vx += this.cx < h.x + h.w / 2 ? -3 : 3;
      this.groundPounding = false;
    }
  }

  private groundSlam(world: World) {
    world.sound.explosion();
    world.shake(8);
    world.spawnParticles(this.cx, this.y + this.h, 22, "#fbbf24", {
      speed: 5,
      life: 25,
      size: 3,
      gravity: 0.18,
    });
    for (const bot of world.bots) {
      if (bot.dead) continue;
      const dx = bot.cx - this.cx;
      const dy = bot.cy - (this.y + this.h);
      if (Math.hypot(dx, dy) > 92) continue;
      bot.takeDamage(38 * this.damageMult, world);
      bot.vx += Math.sign(dx || 1) * 6;
      bot.vy = -7;
    }
  }

  private melee(world: World) {
    this.meleeCooldown = 32;
    this.meleeTimer = 10;
    let connected = false;
    for (const bot of world.bots) {
      if (bot.dead) continue;
      const dx = bot.cx - this.cx;
      const dy = bot.cy - this.cy;
      const inFront = Math.sign(dx || this.facing) === this.facing;
      if (!inFront || Math.hypot(dx, dy) > 58) continue;
      bot.takeDamage(34 * this.damageMult, world);
      bot.vx += this.facing * 7;
      bot.vy = -4;
      connected = true;
    }
    world.spawnParticles(this.cx + this.facing * 26, this.cy, connected ? 10 : 5, "#ffffff", {
      speed: 3,
      life: 12,
      size: 2,
      gravity: 0,
    });
    if (connected) world.shake(3);
  }

  private throwGrenade(world: World) {
    this.grenadeCooldown = 210;
    const speed = 7.5;
    world.spawnGrenade(
      new Grenade(
        this.cx + Math.cos(this.aimAngle) * 14,
        this.cy + Math.sin(this.aimAngle) * 10,
        Math.cos(this.aimAngle) * speed + this.vx * 0.35,
        Math.sin(this.aimAngle) * speed - 1.5,
        72 * this.damageMult,
        82 * this.explosionMult
      )
    );
  }

  private fire(world: World, burstShot = false) {
    const w = this.weapon;
    if (!burstShot) this.fireTimer = w.fireRate;
    this.ammo--;
    this.recoilOffset = w.recoil;
    this.muzzleTimer = 4;

    const muzzleX = this.cx + Math.cos(this.aimAngle) * 20;
    const muzzleY = this.cy + Math.sin(this.aimAngle) * 20 - 2;

    for (let i = 0; i < w.pellets; i++) {
      const spread = (Math.random() - 0.5) * w.spread * this.spreadMult * 2;
      const a = this.aimAngle + spread;
      const bullet = new Bullet(
        muzzleX,
        muzzleY,
        Math.cos(a) * w.bulletSpeed * this.bulletSpeedMult,
        Math.sin(a) * w.bulletSpeed * this.bulletSpeedMult,
        w.damage * this.damageMult,
        true,
        w.bulletColor,
        {
          explosiveRadius: (w.explosionRadius ?? 0) * this.explosionMult,
          gravity: w.gravity ?? 0,
          pierce: w.pierce ?? 0,
          rocket: w.projectile === "rocket",
        }
      );
      world.spawnBullet(bullet);
    }
    // shell casing
    world.spawnParticle(
      new Particle(this.cx, this.cy, (Math.random() - 0.5) * 2, -2, "#fbbf24", 30, 2, 0.2)
    );
    // recoil push
    if (!this.isDashing) {
      this.vx -= Math.cos(this.aimAngle) * w.recoil * 0.3;
    }
    world.sound.shoot(this.weaponKey);
    world.shake(w.recoil * 0.6);
  }

  startReload() {
    if (this.reloading || this.ammo === this.magSize) return;
    this.reloading = true;
    this.reloadTimer = Math.round(this.weapon.reloadTime * this.reloadMult);
  }

  setWeapon(weapon: WeaponId) {
    this.weaponKey = weapon;
    this.magSize = WEAPONS[weapon].magSize;
    this.ammo = this.magSize;
    this.reloading = false;
    this.reloadTimer = 0;
    this.burstLeft = 0;
    this.fireTimer = 8;
  }

  resetRoundPerk() {
    this.damageMult = 1;
    this.moveMult = 1;
    this.jumpMult = 1;
    this.reloadMult = 1;
    this.dashCooldownMult = 1;
    this.explosionMult = 1;
    this.spreadMult = 1;
    this.bulletSpeedMult = 1;
    this.maxHp = PLAYER_MAX_HP;
    this.hp = Math.min(this.hp, this.maxHp);
  }

  takeDamage(amount: number, world: World) {
    if (this.invuln > 0) return;
    this.hp -= amount;
    this.flash = 6;
    this.invuln = 30;
    this.combo = 0;
    world.sound.playerHurt();
    world.shake(6);
    world.spawnParticles(this.cx, this.cy, 8, "#ef4444", {
      speed: 3,
      life: 20,
      size: 2,
      gravity: 0.2,
    });
    if (this.hp <= 0) {
      this.hp = 0;
      world.spawnParticles(this.cx, this.cy, 20, "#ef4444", {
        speed: 4,
        life: 30,
        size: 3,
        gravity: 0.2,
      });
    }
  }

  addScore(n: number) {
    this.combo++;
    this.comboTimer = 120;
    const mult = 1 + Math.floor(this.combo / 3) * 0.5;
    this.score += Math.round(n * mult);
  }

  draw(ctx: CanvasRenderingContext2D) {
    // muzzle flash behind
    if (this.muzzleTimer > 0) {
      const mx = this.cx + Math.cos(this.aimAngle) * 22;
      const my = this.cy + Math.sin(this.aimAngle) * 22 - 2;
      drawMuzzle(ctx, mx, my, this.aimAngle, 1 - this.muzzleTimer / 4);
    }
    if (this.meleeTimer > 0) {
      const fade = this.meleeTimer / 10;
      ctx.globalAlpha = fade;
      for (let i = 0; i < 5; i++) {
        px(ctx, this.cx + this.facing * (19 + i * 4), this.cy - 9 + i * 4, 3, 3, "#ffffff");
      }
      ctx.globalAlpha = 1;
    }
    const blink = this.invuln > 0 && Math.floor(this.invuln / 3) % 2 === 0;
    const drawCharacter = this.isFox ? drawFox : drawDuck;
    drawCharacter(ctx, this.cx, this.cy, {
      facing: this.facing,
      aimAngle: this.aimAngle,
      walkPhase: this.walkPhase,
      state: this.state,
      body: this.isFox ? "#fb923c" : PAL.playerBody,
      bodyDark: this.isFox ? "#c2410c" : PAL.playerBodyDark,
      belly: this.isFox ? "#fff7ed" : PAL.playerBelly,
      beak: PAL.playerBeak,
      beakDark: PAL.playerBeakDark,
      flash: this.flash > 0,
      alpha: blink ? 0.4 : 1,
    });
  }
}

// ---------------- Bullet ----------------
export class Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  fromPlayer: boolean;
  color: string;
  life = 90;
  dead = false;
  explosiveRadius: number;
  gravity: number;
  pierceLeft: number;
  rocket: boolean;

  constructor(
    x: number,
    y: number,
    vx: number,
    vy: number,
    damage: number,
    fromPlayer: boolean,
    color: string,
    options: { explosiveRadius?: number; gravity?: number; pierce?: number; rocket?: boolean } = {}
  ) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.damage = damage;
    this.fromPlayer = fromPlayer;
    this.color = color;
    this.explosiveRadius = options.explosiveRadius ?? 0;
    this.gravity = options.gravity ?? 0;
    this.pierceLeft = options.pierce ?? 0;
    this.rocket = options.rocket ?? false;
  }

  update(world: World) {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += this.gravity;
    this.life--;
    if (this.life <= 0) {
      this.impact(world);
      return;
    }
    if (this.rocket && world.time % 2 === 0) {
      world.spawnParticles(this.x - this.vx * 0.4, this.y - this.vy * 0.4, 1, "#94a3b8", {
        speed: 0.7,
        life: 15,
        size: 3,
        gravity: -0.01,
      });
    }
    // platform collision
    for (const p of world.level.platforms) {
      if (p.type === "platform" && !this.rocket) continue;
      if (
        this.x > p.x &&
        this.x < p.x + p.w &&
        this.y > p.y &&
        this.y < p.y + p.h
      ) {
        this.impact(world);
        world.spawnParticles(this.x, this.y, 4, "#fbbf24", {
          speed: 2,
          life: 10,
          size: 2,
          gravity: 0.1,
        });
        return;
      }
    }
    // entity collision
    if (this.fromPlayer) {
      for (const b of world.bots) {
        if (b.dead) continue;
        if (aabb(this.x - 2, this.y - 2, 4, 4, b.x, b.y, b.w, b.h)) {
          if (this.explosiveRadius > 0) {
            this.impact(world);
          } else {
            b.takeDamage(this.damage, world);
            if (this.pierceLeft > 0) {
              this.pierceLeft--;
              this.x += Math.sign(this.vx) * (b.w + 4);
            } else {
              this.dead = true;
            }
          }
          world.spawnParticles(this.x, this.y, 5, "#f87171", {
            speed: 2.5,
            life: 14,
            size: 2,
            gravity: 0.15,
          });
          if (this.dead) return;
        }
      }
    } else {
      const p = world.player;
      if (aabb(this.x - 2, this.y - 2, 4, 4, p.x, p.y, p.w, p.h)) {
        p.takeDamage(this.damage, world);
        this.dead = true;
        return;
      }
    }
  }

  private impact(world: World) {
    if (this.dead) return;
    this.dead = true;
    if (this.explosiveRadius > 0) {
      applyExplosion(world, this.x, this.y, this.damage, this.explosiveRadius, this.fromPlayer);
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (!this.rocket) {
      drawBullet(ctx, this.x, this.y, this.vx, this.vy, this.color);
      return;
    }
    const angle = Math.atan2(this.vy, this.vx);
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(angle);
    px(ctx, -5, -2, 9, 4, "#f8fafc");
    px(ctx, 1, -2, 4, 4, this.color);
    px(ctx, -7, -1, 3, 2, "#fb923c");
    ctx.restore();
  }
}

// ---------------- Particle ----------------
export class Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  dead = false;

  constructor(
    x: number,
    y: number,
    vx: number,
    vy: number,
    color: string,
    life: number,
    size: number,
    gravity: number
  ) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.life = life;
    this.maxLife = life;
    this.size = size;
    this.gravity = gravity;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += this.gravity;
    this.vx *= 0.98;
    this.life--;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D) {
    const a = this.life / this.maxLife;
    drawParticle(ctx, this.x, this.y, this.size, this.color, a);
  }
}

// ---------------- Grenade ----------------
export class Grenade {
  x: number;
  y: number;
  vx: number;
  vy: number;
  timer = 78;
  dead = false;
  damage: number;
  radius: number;

  constructor(x: number, y: number, vx: number, vy: number, damage = 72, radius = 82) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.damage = damage;
    this.radius = radius;
  }

  update(world: World) {
    const prevY = this.y;
    this.x += this.vx;
    for (const p of world.level.platforms) {
      if (p.type === "platform") continue;
      if (this.x > p.x && this.x < p.x + p.w && this.y > p.y && this.y < p.y + p.h) {
        this.x -= this.vx;
        this.vx *= -0.55;
        break;
      }
    }
    this.y += this.vy;
    this.vy += 0.28;
    this.vx *= 0.992;
    for (const p of world.level.platforms) {
      const crossedTop = this.vy > 0 && prevY <= p.y && this.y >= p.y;
      const insideX = this.x > p.x && this.x < p.x + p.w;
      if (!crossedTop || !insideX) continue;
      this.y = p.y - 2;
      this.vy *= -0.48;
      this.vx *= 0.82;
      break;
    }
    this.timer--;
    if (this.timer <= 0 || this.y > world.level.height + 60) {
      this.dead = true;
      applyExplosion(world, this.x, this.y, this.damage, this.radius, true);
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    const blink = this.timer < 30 && Math.floor(this.timer / 4) % 2 === 0;
    px(ctx, this.x - 3, this.y - 3, 6, 6, blink ? "#ffffff" : "#22c55e");
    px(ctx, this.x - 1, this.y - 5, 2, 2, "#fbbf24");
  }
}

// ---------------- Pickups ----------------
export class Pickup {
  x: number;
  y: number;
  vy = -2;
  type: "health" | "ammo";
  dead = false;
  life = 720;

  constructor(x: number, y: number, type: "health" | "ammo") {
    this.x = x;
    this.y = y;
    this.type = type;
  }

  update(world: World) {
    const prevY = this.y;
    this.y += this.vy;
    this.vy += 0.25;
    for (const p of world.level.platforms) {
      if (this.vy < 0 || prevY > p.y || this.y < p.y || this.x < p.x || this.x > p.x + p.w) continue;
      this.y = p.y - 6;
      this.vy = 0;
      break;
    }
    if (aabb(this.x - 6, this.y - 6, 12, 12, world.player.x, world.player.y, world.player.w, world.player.h)) {
      if (this.type === "health") {
        world.player.hp = Math.min(world.player.maxHp, world.player.hp + 28);
      } else {
        world.player.ammo = Math.min(world.player.magSize, world.player.ammo + Math.ceil(world.player.magSize * 0.45));
      }
      world.sound.pickup();
      world.spawnParticles(this.x, this.y, 10, this.type === "health" ? "#4ade80" : "#fde047", {
        speed: 2.5,
        life: 18,
        size: 2,
        gravity: 0,
      });
      this.dead = true;
    }
    this.life--;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, time: number) {
    const bob = Math.sin(time * 0.12 + this.x) * 2;
    if (this.type === "health") {
      px(ctx, this.x - 6, this.y - 6 + bob, 12, 12, "#14532d");
      px(ctx, this.x - 1, this.y - 4 + bob, 3, 8, "#4ade80");
      px(ctx, this.x - 4, this.y - 1 + bob, 9, 3, "#4ade80");
    } else {
      px(ctx, this.x - 6, this.y - 5 + bob, 12, 10, "#713f12");
      px(ctx, this.x - 3, this.y - 3 + bob, 2, 6, "#fde047");
      px(ctx, this.x + 1, this.y - 3 + bob, 2, 6, "#fde047");
    }
  }
}

// ---------------- Bot ----------------
type BotKind = "grunt" | "jumper" | "heavy" | "fox";

export class Bot {
  x: number;
  y: number;
  w = 20;
  h = 28;
  vx = 0;
  vy = 0;
  facing: 1 | -1 = 1;
  hp: number;
  maxHp: number;
  onGround = false;
  kind: BotKind;
  dead = false;
  flash = 0;
  fireTimer: number;
  walkPhase = 0;
  state: "idle" | "run" | "jump" | "fall" = "idle";
  aimAngle = 0;
  aggro = false;
  jumpCooldown = 0;
  hitFlash = 0;
  body: string;
  bodyDark: string;
  belly: string;

  // AI
  private patrolDir: 1 | -1 = 1;
  private thinkTimer = 0;
  private stuckTimer = 0;
  private lastX: number;

  constructor(x: number, y: number, kind: BotKind, difficulty: GameConfig["difficulty"]) {
    this.x = x;
    this.y = y;
    this.kind = kind;
    this.lastX = x;
    const diffMul =
      difficulty === "easy" ? 0.7 : difficulty === "hard" ? 1.4 : 1;
    if (kind === "heavy") {
      this.hp = this.maxHp = Math.round(160 * diffMul);
      this.w = 24;
      this.h = 32;
      this.body = PAL.botPurple;
      this.bodyDark = PAL.botPurpleDark;
      this.belly = "#f3e8ff";
      this.fireTimer = 60;
    } else if (kind === "jumper") {
      this.hp = this.maxHp = Math.round(50 * diffMul);
      this.body = PAL.botOrange;
      this.bodyDark = PAL.botOrangeDark;
      this.belly = "#ffedd5";
      this.fireTimer = 40;
    } else if (kind === "fox") {
      this.hp = this.maxHp = Math.round(90 * diffMul);
      this.w = 22;
      this.h = 30;
      this.body = "#fb923c";
      this.bodyDark = "#c2410c";
      this.belly = "#fff7ed";
      this.fireTimer = 42;
    } else {
      this.hp = this.maxHp = Math.round(70 * diffMul);
      this.body = PAL.botBody;
      this.bodyDark = PAL.botBodyDark;
      this.belly = PAL.botBelly;
      this.fireTimer = 50;
    }
  }

  get cx() {
    return this.x + this.w / 2;
  }
  get cy() {
    return this.y + this.h / 2;
  }

  update(world: World) {
    if (this.dead) return;
    if (this.flash > 0) this.flash--;
    if (this.hitFlash > 0) this.hitFlash--;
    if (this.fireTimer > 0) this.fireTimer--;
    if (this.jumpCooldown > 0) this.jumpCooldown--;

    const player = world.player;
    const dx = player.cx - this.cx;
    const dy = player.cy - this.cy;
    const dist = Math.hypot(dx, dy);

    const aggroRange = this.kind === "heavy" ? 360 : 420;
    if (dist < aggroRange) this.aggro = true;
    if (dist > aggroRange + 200) this.aggro = false;

    // line of sight
    const los = this.hasLineOfSight(world, player.cx, player.cy);
    this.aimAngle = Math.atan2(dy, dx);
    this.facing = dx >= 0 ? 1 : -1;

    const diffAcc =
      world.config.difficulty === "easy"
        ? 0.5
        : world.config.difficulty === "hard"
        ? 0.9
        : 0.7;

    if (this.aggro && los && dist < 460) {
      // combat: move toward player but keep some distance
      const idealDist = this.kind === "heavy" ? 180 : 220;
      if (dist > idealDist + 40) {
        this.vx += this.facing * MOVE_ACCEL * diffAcc;
      } else if (dist < idealDist - 40) {
        this.vx -= this.facing * MOVE_ACCEL * diffAcc;
      } else {
        this.vx *= 0.8;
      }
      // strafe occasionally
      if (this.thinkTimer <= 0) {
        this.patrolDir = Math.random() < 0.5 ? 1 : -1;
        this.thinkTimer = 60 + Math.random() * 60;
      }
      this.thinkTimer--;

      // jump to reach player if above
      if (dy < -40 && this.onGround && this.jumpCooldown <= 0) {
        this.vy = -JUMP_FORCE * 0.95;
        this.jumpCooldown = 30;
      }
      // jump over gaps / obstacles
      if (this.onGround && this.jumpCooldown <= 0) {
        const ahead = this.facing * 24;
        const footX = this.cx + ahead;
        const footY = this.y + this.h + 4;
        let groundAhead = false;
        for (const p of world.level.platforms) {
          if (p.type === "wall") continue;
          if (footX > p.x && footX < p.x + p.w && footY > p.y && footY < p.y + 10) {
            groundAhead = true;
            break;
          }
        }
        if (!groundAhead && Math.abs(dx) > 30) {
          this.vy = -JUMP_FORCE * 0.9;
          this.jumpCooldown = 25;
        }
        // wall ahead? jump
        const wallCheckX = this.cx + this.facing * (this.w / 2 + 6);
        for (const p of world.level.platforms) {
          if (p.type === "platform") continue;
          if (
            wallCheckX > p.x &&
            wallCheckX < p.x + p.w &&
            this.y + this.h > p.y + 4 &&
            this.y < p.y + p.h
          ) {
            this.vy = -JUMP_FORCE * 0.95;
            this.jumpCooldown = 30;
            break;
          }
        }
      }

      // shoot
      if (this.fireTimer <= 0 && dist < 440) {
        this.shoot(world);
      }
    } else {
      // patrol
      this.vx += this.patrolDir * MOVE_ACCEL * 0.6;
      if (this.thinkTimer <= 0) {
        this.patrolDir = Math.random() < 0.5 ? 1 : -1;
        this.thinkTimer = 80 + Math.random() * 80;
      }
      this.thinkTimer--;
      // turn at edges
      if (this.onGround) {
        const ahead = this.patrolDir * 24;
        const footX = this.cx + ahead;
        const footY = this.y + this.h + 4;
        let groundAhead = false;
        for (const p of world.level.platforms) {
          if (p.type === "wall") continue;
          if (footX > p.x && footX < p.x + p.w && footY > p.y && footY < p.y + 10) {
            groundAhead = true;
            break;
          }
        }
        if (!groundAhead) this.patrolDir = (this.patrolDir * -1) as 1 | -1;
      }
    }

    // friction
    this.vx *= this.onGround ? MOVE_FRICTION : AIR_FRICTION;
    this.vx = Math.max(-MAX_RUN * 0.8, Math.min(MAX_RUN * 0.8, this.vx));

    // gravity
    this.vy += GRAVITY;
    if (this.vy > MAX_FALL) this.vy = MAX_FALL;

    // detect stuck
    if (Math.abs(this.x - this.lastX) < 0.3 && this.onGround) {
      this.stuckTimer++;
      if (this.stuckTimer > 30 && this.jumpCooldown <= 0) {
        this.vy = -JUMP_FORCE * 0.9;
        this.jumpCooldown = 30;
        this.patrolDir = (this.patrolDir * -1) as 1 | -1;
        this.stuckTimer = 0;
      }
    } else {
      this.stuckTimer = 0;
    }
    this.lastX = this.x;

    this.moveAndCollide(world.level);

    for (const pad of world.level.jumpPads) {
      const feetY = this.y + this.h;
      if (this.x + this.w > pad.x && this.x < pad.x + pad.w && feetY >= pad.y - 2 && feetY <= pad.y + 9) {
        this.vy = -Math.max(27, pad.power * 1.45);
        this.onGround = false;
      }
    }
    for (const hazard of world.level.hazards) {
      if (aabb(this.x, this.y, this.w, this.h, hazard.x, hazard.y, hazard.w, hazard.h)) {
        this.takeDamage(hazard.type === "lava" ? 999 : 45, world);
        this.vy = -7;
        break;
      }
    }

    // anim
    if (!this.onGround) this.state = this.vy < 0 ? "jump" : "fall";
    else if (Math.abs(this.vx) > 0.3) this.state = "run";
    else this.state = "idle";
    if (this.state === "run")
      this.walkPhase = (this.walkPhase + Math.abs(this.vx) * 0.04) % 1;

    // fell out
    if (this.y > world.level.height + 100) {
      this.die(world);
    }
  }

  private hasLineOfSight(world: World, tx: number, ty: number): boolean {
    const steps = 20;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = this.cx + (tx - this.cx) * t;
      const y = this.cy + (ty - this.cy) * t;
      for (const p of world.level.platforms) {
        if (p.type === "platform") continue;
        if (x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h) {
          return false;
        }
      }
    }
    return true;
  }

  private moveAndCollide(level: LevelData) {
    // X
    this.x += this.vx;
    for (const p of level.platforms) {
      if (p.type === "platform") continue;
      if (aabb(this.x, this.y, this.w, this.h, p.x, p.y, p.w, p.h)) {
        if (this.vx > 0) this.x = p.x - this.w;
        else if (this.vx < 0) this.x = p.x + p.w;
        this.vx = 0;
      }
    }
    // Y
    const prevBottom = this.y + this.h;
    this.y += this.vy;
    this.onGround = false;
    for (const p of level.platforms) {
      if (!aabb(this.x, this.y, this.w, this.h, p.x, p.y, p.w, p.h)) continue;
      if (p.type === "platform") {
        if (this.vy > 0 && prevBottom <= p.y + 1) {
          this.y = p.y - this.h;
          this.vy = 0;
          this.onGround = true;
        }
        continue;
      }
      if (this.vy > 0) {
        this.y = p.y - this.h;
        this.vy = 0;
        this.onGround = true;
      } else if (this.vy < 0) {
        this.y = p.y + p.h;
        this.vy = 0;
      }
    }
  }

  private shoot(world: World) {
    const w =
      this.kind === "heavy"
        ? { damage: 10, speed: 7, spread: 0.18, pellets: 3, color: "#c084fc", rate: 70 }
        : this.kind === "jumper"
        ? { damage: 8, speed: 9, spread: 0.08, pellets: 1, color: "#fb923c", rate: 38 }
        : { damage: 9, speed: 8, spread: 0.12, pellets: 1, color: "#f87171", rate: 52 };
    this.fireTimer = w.rate;
    world.sound.shoot(this.kind === "heavy" ? "shotgun" : "pistol");
    const muzzleX = this.cx + Math.cos(this.aimAngle) * 20;
    const muzzleY = this.cy + Math.sin(this.aimAngle) * 20 - 2;
    for (let i = 0; i < w.pellets; i++) {
      const spread = (Math.random() - 0.5) * w.spread * 2;
      const a = this.aimAngle + spread;
      world.spawnBullet(
        new Bullet(
          muzzleX,
          muzzleY,
          Math.cos(a) * w.speed,
          Math.sin(a) * w.speed,
          w.damage,
          false,
          w.color
        )
      );
    }
    // muzzle flash particle
    world.spawnParticles(muzzleX, muzzleY, 3, w.color, {
      speed: 1.5,
      life: 8,
      size: 2,
      gravity: 0,
    });
  }

  takeDamage(amount: number, world: World) {
    if (this.dead) return;
    this.hp -= amount;
    this.flash = 5;
    this.hitFlash = 8;
    this.aggro = true;
    world.sound.hit();
    world.spawnParticles(this.cx, this.cy, 4, this.body, {
      speed: 2,
      life: 12,
      size: 2,
      gravity: 0.15,
    });
    if (this.hp <= 0) {
      this.die(world);
    }
  }

  private die(world: World) {
    if (this.dead) return;
    this.dead = true;
    world.sound.botDeath();
    const reward = this.kind === "heavy" ? 150 : this.kind === "jumper" ? 80 : 100;
    world.player.addScore(reward);
    const dropRoll = Math.random();
    if (dropRoll < 0.16) world.spawnPickup(new Pickup(this.cx, this.cy, "health"));
    else if (dropRoll < 0.34) world.spawnPickup(new Pickup(this.cx, this.cy, "ammo"));
    world.spawnParticles(this.cx, this.cy, 18, this.body, {
      speed: 4,
      life: 28,
      size: 3,
      gravity: 0.2,
    });
    world.spawnParticles(this.cx, this.cy, 8, "#fbbf24", {
      speed: 3,
      life: 24,
      size: 2,
      gravity: 0.1,
    });
    world.shake(4);
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.dead) return;
    const drawCharacter = this.kind === "fox" ? drawFox : drawDuck;
    drawCharacter(ctx, this.cx, this.cy, {
      facing: this.facing,
      aimAngle: this.aimAngle,
      walkPhase: this.walkPhase,
      state: this.state,
      body: this.body,
      bodyDark: this.bodyDark,
      belly: this.belly,
      beak: PAL.botBeak,
      beakDark: PAL.botBeakDark,
      flash: this.flash > 0,
    });
    // health bar above bot
    if (this.hp < this.maxHp) {
      const bw = this.w + 6;
      drawHealthBar(ctx, this.cx - bw / 2, this.y - 8, bw, 3, this.hp / this.maxHp);
    }
  }
}
