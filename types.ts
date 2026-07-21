import type { Hazard, JumpPad, LevelTheme, MapId, Platform, WeaponId } from "./types";

export interface WeaponSpawn {
  x: number;
  y: number;
  weapon: WeaponId;
  active: boolean;
  respawn: number;
}

export interface Decoration {
  x: number;
  y: number;
  w: number;
  h: number;
  type: "house" | "tree" | "windmill" | "billboard" | "antenna" | "crane" | "pipe" | "gear" | "crystal" | "island";
  variant?: number;
}

export interface LevelData {
  id: LevelTheme;
  name: string;
  width: number;
  height: number;
  platforms: Platform[];
  hazards: Hazard[];
  jumpPads: JumpPad[];
  spawnPoints: { x: number; y: number }[];
  playerSpawn: { x: number; y: number };
  weaponSpawns: WeaponSpawn[];
  decorations: Decoration[];
}

function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function finish(
  id: LevelTheme,
  name: string,
  width: number,
  height: number,
  platforms: Platform[],
  hazards: Hazard[],
  jumpPads: JumpPad[],
  playerSpawn: { x: number; y: number },
  decorations: Decoration[] = []
): LevelData {
  platforms.push({ x: -40, y: 0, w: 40, h: height, type: "wall" });
  platforms.push({ x: width, y: 0, w: 40, h: height, type: "wall" });
  const spawnPoints = platforms
    .filter((p) => p.type !== "wall" && p.w >= 60)
    .map((p) => ({ x: p.x + p.w / 2, y: p.y - 42 }))
    .filter((s) => Math.hypot(s.x - playerSpawn.x, s.y - playerSpawn.y) > 120);
  const weapons: WeaponId[] = ["smg", "shotgun", "rifle", "burst", "sniper", "launcher"];
  const available = [...spawnPoints].sort(() => Math.random() - 0.5);
  const weaponSpawns: WeaponSpawn[] = available.slice(0, Math.min(8, available.length)).map((spot) => ({
    x: spot.x,
    y: spot.y + 28,
    weapon: weapons[Math.floor(Math.random() * weapons.length)],
    active: true,
    respawn: 0,
  }));
  return { id, name, width, height, platforms, hazards, jumpPads, spawnPoints, playerSpawn, weaponSpawns, decorations };
}

function wilds(seed: number): LevelData {
  const rng = mulberry32(seed);
  const W = 2600;
  const H = 1280;
  const platforms: Platform[] = [];
  const hazards: Hazard[] = [];
  const jumpPads: JumpPad[] = [];
  const groundY = H - 60;
  const pits = [
    { x: 520, w: 90 },
    { x: 1180, w: 110 },
    { x: 1820, w: 80 },
  ];
  let gx = 0;
  for (const pit of pits) {
    platforms.push({ x: gx, y: groundY, w: pit.x - gx, h: 60, type: "ground" });
    gx = pit.x + pit.w;
  }
  platforms.push({ x: gx, y: groundY, w: W - gx, h: 60, type: "ground" });
  for (const y of [H - 200, H - 330, H - 470, H - 610, H - 750]) {
    let x = 70 + rng() * 100;
    while (x < W - 180) {
      const w = 80 + Math.floor(rng() * 115);
      if (rng() > 0.16) platforms.push({ x, y, w, h: 16, type: "platform" });
      x += w + 65 + Math.floor(rng() * 105);
    }
  }
  for (const x of [420, 880, 1340, 1750, 2200]) {
    const h = 160 + Math.floor(rng() * 110);
    platforms.push({ x, y: groundY - h, w: 24, h, type: "wall" });
  }
  platforms.push({ x: 700, y: H - 430, w: 24, h: 130, type: "wall" });
  platforms.push({ x: 1500, y: H - 540, w: 24, h: 150, type: "wall" });
  // Village roofs are playable routes rather than background-only scenery.
  for (const home of [{ x: 120, w: 250 }, { x: 980, w: 280 }, { x: 1900, w: 260 }]) {
    platforms.push({ x: home.x + 15, y: groundY - 150, w: home.w - 30, h: 14, type: "platform" });
    platforms.push({ x: home.x, y: groundY - 118, w: 20, h: 118, type: "wall" });
    platforms.push({ x: home.x + home.w - 20, y: groundY - 118, w: 20, h: 118, type: "wall" });
  }
  jumpPads.push({ x: 330, y: groundY - 6, w: 34, power: 15.5 });
  jumpPads.push({ x: 2030, y: groundY - 6, w: 34, power: 16 });
  return finish("wilds", "Hearthwood Village", W, H, platforms, hazards, jumpPads, {
    x: 110,
    y: groundY - 80,
  }, [
    { x: 120, y: groundY - 150, w: 250, h: 150, type: "house", variant: 0 },
    { x: 980, y: groundY - 150, w: 280, h: 150, type: "house", variant: 1 },
    { x: 1900, y: groundY - 150, w: 260, h: 150, type: "house", variant: 2 },
    { x: 520, y: groundY - 210, w: 120, h: 210, type: "windmill" },
    { x: 760, y: groundY - 100, w: 65, h: 100, type: "tree", variant: 1 },
    { x: 2310, y: groundY - 110, w: 70, h: 110, type: "tree", variant: 2 },
  ]);
}

function rooftops(): LevelData {
  const W = 2850;
  const H = 1050;
  const platforms: Platform[] = [];
  const hazards: Hazard[] = [];
  const jumpPads: JumpPad[] = [];
  const buildings = [
    { x: 0, w: 370, y: 850 },
    { x: 450, w: 300, y: 760 },
    { x: 825, w: 430, y: 880 },
    { x: 1335, w: 300, y: 690 },
    { x: 1715, w: 390, y: 810 },
    { x: 2190, w: 250, y: 650 },
    { x: 2520, w: 330, y: 835 },
  ];
  for (const b of buildings) {
    platforms.push({ x: b.x, y: b.y, w: b.w, h: H - b.y, type: "ground" });
    platforms.push({ x: b.x + 40, y: b.y - 125, w: 110, h: 14, type: "platform" });
    if (b.w > 320) {
      platforms.push({ x: b.x + b.w - 135, y: b.y - 225, w: 95, h: 14, type: "platform" });
    }
  }
  platforms.push({ x: 610, y: 505, w: 160, h: 14, type: "platform" });
  platforms.push({ x: 1080, y: 570, w: 170, h: 14, type: "platform" });
  platforms.push({ x: 1580, y: 430, w: 150, h: 14, type: "platform" });
  platforms.push({ x: 2050, y: 500, w: 160, h: 14, type: "platform" });
  platforms.push({ x: 2350, y: 380, w: 145, h: 14, type: "platform" });
  platforms.push({ x: 1260, y: 500, w: 22, h: 190, type: "wall" });
  platforms.push({ x: 2110, y: 610, w: 22, h: 200, type: "wall" });
  jumpPads.push({ x: 310, y: 844, w: 36, power: 16.5 });
  jumpPads.push({ x: 1170, y: 874, w: 36, power: 17 });
  jumpPads.push({ x: 2020, y: 804, w: 36, power: 16.5 });
  return finish("rooftops", "Neon Megacity", W, H, platforms, hazards, jumpPads, {
    x: 100,
    y: 770,
  }, [
    { x: 470, y: 560, w: 250, h: 100, type: "billboard", variant: 0 },
    { x: 1390, y: 505, w: 170, h: 90, type: "billboard", variant: 1 },
    { x: 2280, y: 430, w: 95, h: 220, type: "antenna" },
    { x: 1740, y: 480, w: 300, h: 330, type: "crane" },
  ]);
}

function foundry(): LevelData {
  const W = 2450;
  const H = 1380;
  const platforms: Platform[] = [];
  const hazards: Hazard[] = [];
  const jumpPads: JumpPad[] = [];
  const floorY = H - 70;
  for (const floor of [
    { x: 0, w: 420 },
    { x: 610, w: 420 },
    { x: 1220, w: 410 },
    { x: 1810, w: 640 },
  ]) {
    platforms.push({ x: floor.x, y: floorY, w: floor.w, h: 70, type: "ground" });
  }
  for (const gap of [
    { x: 420, w: 190 },
    { x: 1030, w: 190 },
    { x: 1630, w: 180 },
  ]) {
    hazards.push({ x: gap.x, y: floorY + 12, w: gap.w, h: 58, type: "lava" });
  }
  for (const y of [1130, 960, 790, 620, 450]) {
    const offset = ((floorY - y) / 170) % 2 === 0 ? 70 : 250;
    for (let x = offset; x < W - 130; x += 390) {
      platforms.push({ x, y, w: 175, h: 14, type: "platform" });
    }
  }
  for (const x of [520, 1120, 1720, 2220]) {
    platforms.push({ x, y: 760, w: 26, h: 550, type: "wall" });
  }
  for (const x of [350, 930, 1530, 2100]) {
    jumpPads.push({ x, y: floorY - 6, w: 38, power: 18 });
  }
  return finish("foundry", "Titan Foundry", W, H, platforms, hazards, jumpPads, {
    x: 100,
    y: floorY - 80,
  }, [
    { x: 180, y: floorY - 240, w: 230, h: 240, type: "pipe", variant: 0 },
    { x: 730, y: floorY - 300, w: 260, h: 300, type: "gear", variant: 1 },
    { x: 1280, y: floorY - 250, w: 290, h: 250, type: "pipe", variant: 2 },
    { x: 1900, y: floorY - 320, w: 350, h: 320, type: "gear", variant: 2 },
  ]);
}

function caverns(seed: number): LevelData {
  const rng = mulberry32(seed + 91);
  const W = 2550;
  const H = 1320;
  const platforms: Platform[] = [];
  const hazards: Hazard[] = [];
  const jumpPads: JumpPad[] = [];
  const islands = [
    { x: 0, y: 1100, w: 360, h: 75 }, { x: 450, y: 930, w: 280, h: 65 },
    { x: 820, y: 1140, w: 390, h: 80 }, { x: 1280, y: 820, w: 330, h: 70 },
    { x: 1690, y: 1040, w: 310, h: 70 }, { x: 2080, y: 760, w: 360, h: 75 },
    { x: 720, y: 520, w: 240, h: 60 }, { x: 1510, y: 390, w: 270, h: 60 },
  ];
  for (const island of islands) {
    platforms.push({ x: island.x, y: island.y, w: island.w, h: island.h, type: "ground" });
    if (island.w > 300) platforms.push({ x: island.x + island.w * 0.3, y: island.y - 125, w: 105, h: 14, type: "platform" });
  }
  platforms.push({ x: 1060, y: 610, w: 24, h: 270, type: "wall" });
  platforms.push({ x: 1950, y: 480, w: 24, h: 300, type: "wall" });
  hazards.push({ x: 1020, y: 1126, w: 65, h: 14, type: "spikes" });
  hazards.push({ x: 1800, y: 1026, w: 55, h: 14, type: "spikes" });
  jumpPads.push({ x: 270, y: 1094, w: 42, power: 24 });
  jumpPads.push({ x: 1120, y: 1134, w: 42, power: 24 });
  jumpPads.push({ x: 1900, y: 1034, w: 42, power: 25 });
  const decorations: Decoration[] = islands.map((island, index) => ({ ...island, type: "island", variant: index % 3 }));
  for (let i = 0; i < 12; i++) decorations.push({ x: 160 + i * 205 + rng() * 60, y: 180 + rng() * 750, w: 28, h: 60, type: "crystal", variant: i % 3 });
  return finish("caverns", "Aether Sky Isles", W, H, platforms, hazards, jumpPads, { x: 95, y: 1010 }, decorations);
}

export function generateLevel(map: MapId = "wilds", seed = 42): LevelData {
  const maps: LevelTheme[] = ["wilds", "rooftops", "foundry", "caverns"];
  const resolved = map === "random" ? maps[Math.abs(seed) % maps.length] : map;
  if (resolved === "rooftops") return rooftops();
  if (resolved === "foundry") return foundry();
  if (resolved === "caverns") return caverns(seed);
  return wilds(seed);
}