export type Vec2 = { x: number; y: number };
export type Facing = 1 | -1;

export type GameState = "menu" | "playing" | "paused" | "gameover" | "victory";

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  downPressed: boolean;
  jump: boolean;
  jumpPressed: boolean; // edge
  dash: boolean;
  dashPressed: boolean; // edge
  shoot: boolean;
  shootPressed: boolean;
  meleePressed: boolean;
  grenadePressed: boolean;
  mouseX: number;
  mouseY: number;
}

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  type: "ground" | "platform" | "wall";
}

export interface Hazard {
  x: number;
  y: number;
  w: number;
  h: number;
  type: "lava" | "spikes";
}

export interface JumpPad {
  x: number;
  y: number;
  w: number;
  power: number;
}

export type WeaponId =
  | "pistol"
  | "smg"
  | "shotgun"
  | "rifle"
  | "burst"
  | "sniper"
  | "launcher";

export type MapId = "random" | "wilds" | "rooftops" | "foundry" | "caverns";
export type LevelTheme = Exclude<MapId, "random">;
export type EnemyMode = "ducks" | "foxes" | "mixed";
export type Language = "en" | "ru";

export interface PerkChoice {
  id: string;
  label: string;
  desc: string;
}

export interface EngineCallbacks {
  onHealth: (hp: number, max: number) => void;
  onAmmo: (ammo: number, max: number, reloading: boolean, reloadProgress: number) => void;
  onScore: (score: number) => void;
  onWave: (wave: number, total: number) => void;
  onBots: (alive: number, total: number) => void;
  onGameOver: (won: boolean, score: number, wave: number) => void;
  onCombo: (combo: number) => void;
  onMap: (name: string) => void;
  onWeapon: (weapon: WeaponId) => void;
  onPerkChoices: (choices: PerkChoice[]) => void;
}

export interface GameConfig {
  difficulty: "easy" | "normal" | "hard";
  map: MapId;
  online: boolean;
  enemyMode: EnemyMode;
  language: Language;
  roomId: string;
  playerName: string;
  isHost: boolean;
}
