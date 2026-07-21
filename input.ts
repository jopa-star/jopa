import type { WeaponId } from "./types";

// Virtual resolution - pixel art look
export const VIEW_W = 640;
export const VIEW_H = 360;

// Physics
export const GRAVITY = 0.55;
export const MAX_FALL = 13;
export const MOVE_ACCEL = 0.9;
export const MOVE_FRICTION = 0.78;
export const AIR_FRICTION = 0.92;
export const MAX_RUN = 4.2;
export const JUMP_FORCE = 10.2;
export const DOUBLE_JUMP_FORCE = 9.2;
export const WALL_JUMP_FORCE_X = 6.5;
export const WALL_JUMP_FORCE_Y = 9.8;
export const WALL_SLIDE_SPEED = 1.6;
export const DASH_SPEED = 11.5;
export const DASH_DURATION = 9; // frames
export const DASH_COOLDOWN = 38;
export const COYOTE_TIME = 6;
export const JUMP_BUFFER = 6;

// Player
export const PLAYER_W = 20;
export const PLAYER_H = 28;
export const PLAYER_MAX_HP = 100;

// Weapons
export interface WeaponDef {
  name: string;
  damage: number;
  fireRate: number; // frames between shots
  bulletSpeed: number;
  spread: number; // radians
  pellets: number;
  magSize: number;
  reloadTime: number; // frames
  bulletColor: string;
  auto: boolean;
  recoil: number;
  trait: string;
  projectile?: "bullet" | "rocket";
  explosionRadius?: number;
  gravity?: number;
  pierce?: number;
  burstCount?: number;
  burstGap?: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pistol: {
    name: "Pistol",
    damage: 26,
    fireRate: 16,
    bulletSpeed: 11,
    spread: 0.03,
    pellets: 1,
    magSize: 12,
    reloadTime: 55,
    bulletColor: "#ffe66d",
    auto: false,
    recoil: 1.4,
    trait: "Reliable sidearm",
  },
  smg: {
    name: "SMG",
    damage: 14,
    fireRate: 5,
    bulletSpeed: 12,
    spread: 0.12,
    pellets: 1,
    magSize: 30,
    reloadTime: 75,
    bulletColor: "#7dd3fc",
    auto: true,
    recoil: 0.7,
    trait: "Fast automatic fire",
  },
  shotgun: {
    name: "Shotgun",
    damage: 12,
    fireRate: 34,
    bulletSpeed: 10,
    spread: 0.32,
    pellets: 6,
    magSize: 6,
    reloadTime: 90,
    bulletColor: "#fb923c",
    auto: false,
    recoil: 3.2,
    trait: "Six-pellet blast",
  },
  rifle: {
    name: "Assault Rifle",
    damage: 20,
    fireRate: 9,
    bulletSpeed: 14,
    spread: 0.045,
    pellets: 1,
    magSize: 24,
    reloadTime: 78,
    bulletColor: "#86efac",
    auto: true,
    recoil: 1.1,
    trait: "Accurate automatic",
  },
  burst: {
    name: "Burst Rifle",
    damage: 18,
    fireRate: 28,
    bulletSpeed: 15,
    spread: 0.035,
    pellets: 1,
    magSize: 21,
    reloadTime: 72,
    bulletColor: "#f0abfc",
    auto: false,
    recoil: 1,
    trait: "Three-round burst",
    burstCount: 3,
    burstGap: 4,
  },
  sniper: {
    name: "Rail Rifle",
    damage: 88,
    fireRate: 52,
    bulletSpeed: 22,
    spread: 0.006,
    pellets: 1,
    magSize: 5,
    reloadTime: 100,
    bulletColor: "#e0f2fe",
    auto: false,
    recoil: 4.2,
    trait: "Pierces two targets",
    pierce: 2,
  },
  launcher: {
    name: "Egg Launcher",
    damage: 62,
    fireRate: 48,
    bulletSpeed: 7.5,
    spread: 0.025,
    pellets: 1,
    magSize: 4,
    reloadTime: 110,
    bulletColor: "#fef08a",
    auto: false,
    recoil: 4.8,
    trait: "Explosive splash",
    projectile: "rocket",
    explosionRadius: 62,
    gravity: 0.035,
  },
};

// Palette
export const PAL = {
  skyTop: "#1a1033",
  skyBottom: "#3b1d52",
  sun: "#ffd166",
  cloud: "#5b3a8c",
  cloudLight: "#7c52b8",
  mountain: "#2a1745",
  mountainLight: "#3a2160",
  ground: "#3a2a1a",
  groundTop: "#5a8c3a",
  groundDark: "#241a10",
  platform: "#4a3526",
  platformTop: "#6ba83f",
  platformEdge: "#2e2014",
  wall: "#334155",
  wallTop: "#475569",
  playerBody: "#4ade80",
  playerBodyDark: "#16a34a",
  playerBelly: "#bbf7d0",
  playerBeak: "#fbbf24",
  playerBeakDark: "#d97706",
  botBody: "#f87171",
  botBodyDark: "#b91c1c",
  botBelly: "#fecaca",
  botBeak: "#fbbf24",
  botBeakDark: "#d97706",
  botPurple: "#c084fc",
  botPurpleDark: "#7e22ce",
  botOrange: "#fb923c",
  botOrangeDark: "#c2410c",
  eye: "#ffffff",
  pupil: "#1a1a1a",
  gun: "#1f2937",
  gunLight: "#4b5563",
  bullet: "#fde047",
  muzzle: "#fef08a",
  hpBack: "#1f2937",
  hpFront: "#22c55e",
  hpMid: "#eab308",
  hpLow: "#ef4444",
  text: "#f8fafc",
};

export const PERKS = [
  { id: "speed", label: "QUICK FEET", desc: "+28% run speed and +18% jump height", effect: "movement_boost" },
  { id: "shield", label: "IRON HIDE", desc: "+40 maximum HP and an instant heal", effect: "hp_boost" },
  { id: "blast", label: "FIRESTORM", desc: "+55% grenade and launcher blast radius", effect: "explosion_boost" },
  { id: "focus", label: "SHARP EYE", desc: "Tighter spread and +25% projectile speed", effect: "aim_boost" },
  { id: "haste", label: "QUICK DRAW", desc: "45% faster reload and dash recovery", effect: "reload_boost" },
  { id: "fury", label: "WILD FURY", desc: "+38% damage from all weapons and attacks", effect: "damage_boost" },
];
