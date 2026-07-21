import { PAL } from "./constants";
import type { Hazard, JumpPad, LevelTheme } from "./types";
import type { Decoration } from "./level";

const THEME = {
  wilds: {
    skyTop: "#1a1033", skyBottom: "#3b1d52", far: "#2a1745", near: "#3a2160",
    ground: "#3a2a1a", top: "#6ba83f", dark: "#241a10", platform: "#4a3526", edge: "#2e2014",
    wall: "#334155", wallTop: "#475569", accent: "#ffd166",
  },
  rooftops: {
    skyTop: "#090a2a", skyBottom: "#3b1763", far: "#15183f", near: "#22275a",
    ground: "#202536", top: "#ec4899", dark: "#111827", platform: "#273449", edge: "#111827",
    wall: "#29324a", wallTop: "#22d3ee", accent: "#f472b6",
  },
  foundry: {
    skyTop: "#1c0d0a", skyBottom: "#4b1f12", far: "#2b1712", near: "#3b2118",
    ground: "#332b28", top: "#f97316", dark: "#1c1917", platform: "#44403c", edge: "#1c1917",
    wall: "#3f3f46", wallTop: "#f59e0b", accent: "#fb923c",
  },
  caverns: {
    skyTop: "#071426", skyBottom: "#122c46", far: "#0b1d32", near: "#173d59",
    ground: "#172033", top: "#38bdf8", dark: "#0b1120", platform: "#23334b", edge: "#0f172a",
    wall: "#26374f", wallTop: "#a78bfa", accent: "#67e8f9",
  },
} satisfies Record<LevelTheme, Record<string, string>>;

// pixel helper - draws a filled rect snapped to integer coords
export function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h));
}

// rounded pixel rect
export function rpx(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  r = 2
) {
  ctx.fillStyle = color;
  const ix = Math.round(x);
  const iy = Math.round(y);
  const iw = Math.ceil(w);
  const ih = Math.ceil(h);
  const ir = Math.min(r, Math.floor(iw / 2), Math.floor(ih / 2));
  ctx.beginPath();
  ctx.moveTo(ix + ir, iy);
  ctx.lineTo(ix + iw - ir, iy);
  ctx.quadraticCurveTo(ix + iw, iy, ix + iw, iy + ir);
  ctx.lineTo(ix + iw, iy + ih - ir);
  ctx.quadraticCurveTo(ix + iw, iy + ih, ix + iw - ir, iy + ih);
  ctx.lineTo(ix + ir, iy + ih);
  ctx.quadraticCurveTo(ix, iy + ih, ix, iy + ih - ir);
  ctx.lineTo(ix, iy + ir);
  ctx.quadraticCurveTo(ix, iy, ix + ir, iy);
  ctx.closePath();
  ctx.fill();
}

export interface DuckDrawOpts {
  facing: 1 | -1;
  aimAngle: number; // radians, 0 = right
  walkPhase: number; // 0..1 cycle
  state: "idle" | "run" | "jump" | "fall" | "dash" | "slide" | "slam";
  body: string;
  bodyDark: string;
  belly: string;
  beak: string;
  beakDark: string;
  flash?: boolean; // damage flash white
  alpha?: number;
}

// Draws a duck centered at (cx, cy) where cy is the vertical center of the body box.
// The duck faces right by default; flip via scale.
export function drawDuck(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  o: DuckDrawOpts
) {
  ctx.save();
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  ctx.translate(cx, cy);
  if (o.facing === -1) ctx.scale(-1, 1);
  if (o.state === "slide") {
    ctx.translate(0, 5);
    ctx.rotate(0.16);
  }

  const flash = o.flash;
  const body = flash ? "#ffffff" : o.body;
  const bodyDark = flash ? "#ffffff" : o.bodyDark;
  const belly = flash ? "#ffffff" : o.belly;
  const beak = flash ? "#ffffff" : o.beak;
  const beakDark = flash ? "#ffffff" : o.beakDark;

  // leg animation
  let legA = 0;
  let legB = 0;
  let bob = 0;
  if (o.state === "run") {
    const p = o.walkPhase * Math.PI * 2;
    legA = Math.sin(p) * 3;
    legB = Math.sin(p + Math.PI) * 3;
    bob = Math.abs(Math.sin(p)) * -1;
  } else if (o.state === "jump") {
    legA = -2;
    legB = -2;
  } else if (o.state === "fall") {
    legA = 2;
    legB = 2;
  } else if (o.state === "dash") {
    legA = -3;
    legB = 3;
  } else if (o.state === "slide") {
    legA = -4;
    legB = -4;
  } else if (o.state === "slam") {
    legA = 3;
    legB = 3;
  }

  // ---- Legs ----
  px(ctx, -5, 9 + bob, 3, 5 + legA, beakDark);
  px(ctx, -5, 13 + bob + legA, 4, 2, beakDark);
  px(ctx, 2, 9 + bob, 3, 5 + legB, beakDark);
  px(ctx, 1, 13 + bob + legB, 4, 2, beakDark);

  // ---- Body ----
  rpx(ctx, -9, -4 + bob, 18, 14, body, 4);
  // belly
  rpx(ctx, -6, 0 + bob, 12, 8, belly, 3);
  // wing
  rpx(ctx, -7, -1 + bob, 9, 8, bodyDark, 3);
  px(ctx, -6, 1 + bob, 7, 2, body);
  // tail
  px(ctx, -10, -2 + bob, 3, 4, bodyDark);

  // ---- Head ----
  const headY = -12 + bob;
  rpx(ctx, -1, headY, 12, 11, body, 4);
  // head tuft
  px(ctx, 2, headY - 2, 3, 3, bodyDark);
  px(ctx, 5, headY - 1, 2, 2, body);
  // cheek/belly on head
  px(ctx, 1, headY + 5, 9, 4, belly);
  // eye
  px(ctx, 6, headY + 2, 4, 4, PAL.eye);
  px(ctx, 8, headY + 3, 2, 3, PAL.pupil);
  px(ctx, 6, headY + 1, 1, 1, "#ffffff");
  // beak
  px(ctx, 10, headY + 4, 5, 3, beak);
  px(ctx, 13, headY + 5, 2, 2, beakDark);
  px(ctx, 10, headY + 7, 5, 1, beakDark);

  // ---- Gun arm (rotates toward aim) ----
  ctx.save();
  ctx.translate(2, 0 + bob);
  // clamp aim so it doesn't flip weirdly when facing left handled by parent scale
  let a = o.aimAngle;
  if (o.facing === -1) a = Math.PI - a;
  ctx.rotate(a);
  // arm
  px(ctx, 0, -2, 8, 4, bodyDark);
  // gun body
  px(ctx, 7, -3, 9, 5, PAL.gun);
  px(ctx, 7, -3, 9, 1, PAL.gunLight);
  px(ctx, 14, -2, 3, 3, PAL.gunLight);
  // grip
  px(ctx, 8, 2, 3, 4, PAL.gun);
  ctx.restore();

  ctx.restore();
}

export function drawFox(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  o: DuckDrawOpts
) {
  ctx.save();
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  ctx.translate(cx, cy);
  if (o.facing === -1) ctx.scale(-1, 1);

  const body = o.flash ? "#ffffff" : o.body;
  const dark = o.flash ? "#ffffff" : o.bodyDark;
  const belly = o.flash ? "#ffffff" : o.belly;
  let bob = 0;
  let stride = 0;
  if (o.state === "run") {
    const phase = o.walkPhase * Math.PI * 2;
    bob = -Math.abs(Math.sin(phase));
    stride = Math.sin(phase) * 3;
  } else if (o.state === "jump") stride = -2;
  else if (o.state === "fall") stride = 2;

  // Large white-tipped tail makes the fox readable at gameplay scale.
  px(ctx, -15, -2 + bob, 8, 7, dark);
  px(ctx, -19, -5 + bob, 7, 7, body);
  px(ctx, -21, -6 + bob, 4, 5, belly);

  px(ctx, -7, 8 + bob, 4, 7 + stride, dark);
  px(ctx, -8, 13 + bob + stride, 6, 2, "#451a03");
  px(ctx, 3, 8 + bob, 4, 7 - stride, dark);
  px(ctx, 2, 13 + bob - stride, 6, 2, "#451a03");

  rpx(ctx, -10, -5 + bob, 20, 15, body, 4);
  px(ctx, -8, 3 + bob, 15, 6, belly);
  px(ctx, -7, -2 + bob, 8, 7, dark);

  // Angular head, pointed ears and long muzzle.
  rpx(ctx, -1, -14 + bob, 13, 12, body, 3);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -13 + bob);
  ctx.lineTo(3, -22 + bob);
  ctx.lineTo(6, -13 + bob);
  ctx.moveTo(7, -14 + bob);
  ctx.lineTo(11, -22 + bob);
  ctx.lineTo(13, -11 + bob);
  ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(2, -14 + bob);
  ctx.lineTo(3, -19 + bob);
  ctx.lineTo(5, -14 + bob);
  ctx.moveTo(9, -14 + bob);
  ctx.lineTo(11, -19 + bob);
  ctx.lineTo(12, -13 + bob);
  ctx.fill();
  px(ctx, 2, -7 + bob, 11, 5, belly);
  px(ctx, 7, -11 + bob, 4, 4, "#ffffff");
  px(ctx, 9, -10 + bob, 2, 3, "#111827");
  px(ctx, 11, -7 + bob, 6, 4, belly);
  px(ctx, 16, -6 + bob, 3, 3, "#111827");

  ctx.save();
  ctx.translate(2, bob);
  let angle = o.aimAngle;
  if (o.facing === -1) angle = Math.PI - angle;
  ctx.rotate(angle);
  px(ctx, 0, -2, 8, 4, dark);
  px(ctx, 7, -3, 10, 5, PAL.gun);
  px(ctx, 8, -3, 9, 1, PAL.gunLight);
  px(ctx, 15, -2, 4, 3, PAL.gunLight);
  px(ctx, 9, 2, 3, 4, PAL.gun);
  ctx.restore();
  ctx.restore();
}

export function drawMuzzle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  t: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const s = 1 - t;
  ctx.globalAlpha = s;
  px(ctx, 0, -3 * s, 8 * s, 6 * s, PAL.muzzle);
  px(ctx, 2, -2 * s, 6 * s, 4 * s, "#fff7cc");
  ctx.restore();
}

export function drawPlatform(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  type: "ground" | "platform" | "wall",
  theme: LevelTheme = "wilds"
) {
  const c = THEME[theme];
  if (type === "wall") {
    px(ctx, x, y, w, h, c.wall);
    // brick pattern
    for (let row = 0; row < h; row += 8) {
      const off = (row / 8) % 2 === 0 ? 0 : 8;
      for (let col = off; col < w; col += 16) {
        px(ctx, x + col, y + row, 1, 8, "#1e293b");
      }
      px(ctx, x, y + row, w, 1, "#1e293b");
    }
    px(ctx, x, y, w, 2, c.wallTop);
    return;
  }
  if (type === "ground") {
    px(ctx, x, y, w, h, c.ground);
    px(ctx, x, y, w, 4, c.top);
    px(ctx, x, y + 4, w, 1, c.edge);
    // dirt texture
    for (let i = 0; i < w; i += 12) {
      px(ctx, x + i + 2, y + 8, 2, 2, c.dark);
      px(ctx, x + i + 7, y + 14, 2, 2, c.dark);
    }
    // grass blades
    for (let i = 0; i < w; i += 6) {
      px(ctx, x + i, y - 2, 1, 2, c.top);
    }
    return;
  }
  // platform
  px(ctx, x, y, w, h, c.platform);
  px(ctx, x, y, w, 3, c.top);
  px(ctx, x, y + 3, w, 1, c.wallTop);
  px(ctx, x, y + h - 2, w, 2, c.edge);
  // supports
  if (h > 6) {
    for (let i = 4; i < w - 4; i += 10) {
      px(ctx, x + i, y + 4, 2, h - 6, c.edge);
    }
  }
}

export function drawBackground(
  ctx: CanvasRenderingContext2D,
  camX: number,
  _camY: number,
  w: number,
  h: number,
  time: number,
  theme: LevelTheme = "wilds"
) {
  const c = THEME[theme];
  // sky gradient
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, c.skyTop);
  g.addColorStop(1, c.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // stars
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 40; i++) {
    const sx = (i * 137.5) % w;
    const sy = (i * 71.3) % (h * 0.6);
    const tw = (Math.sin(time * 0.05 + i) + 1) * 0.5;
    ctx.globalAlpha = 0.3 + tw * 0.5;
    ctx.fillRect(sx, sy, 1, 1);
  }
  ctx.globalAlpha = 1;

  // sun / moon
  const sunX = w - 80;
  const sunY = 60;
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.3;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  if (theme === "wilds") {
    const mx = -camX * 0.2;
    ctx.fillStyle = c.far;
    for (let i = -1; i < 6; i++) {
      const bx = mx + i * 220;
      ctx.beginPath(); ctx.moveTo(bx, h); ctx.lineTo(bx + 110, h - 90); ctx.lineTo(bx + 220, h); ctx.fill();
    }
    const mx2 = -camX * 0.4;
    ctx.fillStyle = c.near;
    for (let i = -1; i < 7; i++) {
      const bx = mx2 + i * 180;
      ctx.beginPath(); ctx.moveTo(bx, h); ctx.lineTo(bx + 90, h - 60); ctx.lineTo(bx + 180, h); ctx.fill();
    }
  }

  // clouds (parallax 0.3)
  if (theme === "wilds") {
    const cx = -camX * 0.3;
    ctx.fillStyle = PAL.cloud;
    for (let i = 0; i < 5; i++) {
      const cxx = cx + i * 260 + 40;
      const cyy = 40 + (i % 2) * 30;
      drawCloud(ctx, cxx, cyy);
    }
  } else if (theme === "rooftops") {
    const sx = -camX * 0.35;
    for (let i = -1; i < 12; i++) {
      const bx = sx + i * 75;
      const bh = 45 + ((i * 37) % 90 + 90) % 90;
      px(ctx, bx, h - bh, 58, bh, "#11152f");
      for (let wy = h - bh + 10; wy < h - 8; wy += 14) {
        px(ctx, bx + 8, wy, 5, 4, i % 2 ? "#22d3ee" : "#f472b6");
        px(ctx, bx + 28, wy, 5, 4, "#fde047");
      }
    }
  } else if (theme === "foundry") {
    const sx = -camX * 0.25;
    for (let i = -1; i < 8; i++) {
      const bx = sx + i * 130;
      px(ctx, bx, h - 120, 70, 120, "#241713");
      px(ctx, bx + 18, h - 190, 20, 70, "#29201d");
      px(ctx, bx + 14, h - 194, 28, 5, "#fb923c");
      ctx.globalAlpha = 0.2 + Math.sin(time * 0.03 + i) * 0.08;
      px(ctx, bx + 10, h - 225, 36, 28, "#d6d3d1");
      ctx.globalAlpha = 1;
    }
  } else {
    // A cloud ocean and distant inverted islands establish the sky-island map.
    ctx.globalAlpha = 0.3;
    for (let i = -1; i < 8; i++) {
      const ix = -camX * 0.14 + i * 150;
      const iy = 115 + (i % 3) * 58;
      ctx.fillStyle = i % 2 ? "#244b68" : "#315b78";
      ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(ix + 100, iy); ctx.lineTo(ix + 62, iy + 55); ctx.lineTo(ix + 38, iy + 82); ctx.fill();
    }
    ctx.fillStyle = "#dbeafe";
    for (let i = 0; i < 9; i++) {
      const x = ((i * 103 - camX * .08) % (w + 140)) - 70;
      px(ctx, x, h - 72 + (i % 2) * 16, 110, 28, "#dbeafe");
      px(ctx, x + 20, h - 88 + (i % 2) * 16, 68, 20, "#e0f2fe");
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 12; i++) {
      const bx = ((i * 83 - camX * 0.2) % (w + 100)) - 40;
      const ch = 20 + (i % 4) * 12;
      ctx.fillStyle = i % 2 ? "#67e8f9" : "#a78bfa";
      ctx.beginPath();
      ctx.moveTo(bx, h);
      ctx.lineTo(bx + 8, h - ch);
      ctx.lineTo(bx + 16, h);
      ctx.fill();
    }
  }
}

export function drawHazard(
  ctx: CanvasRenderingContext2D,
  hazard: Hazard,
  time: number,
  theme: LevelTheme
) {
  if (hazard.type === "lava") {
    px(ctx, hazard.x, hazard.y, hazard.w, hazard.h, "#7c2d12");
    px(ctx, hazard.x, hazard.y, hazard.w, 5, "#f97316");
    for (let x = hazard.x; x < hazard.x + hazard.w; x += 12) {
      const bob = Math.sin(time * 0.12 + x) * 2;
      px(ctx, x, hazard.y - 2 + bob, 7, 3, "#fbbf24");
    }
    return;
  }
  const color = theme === "caverns" ? "#a5f3fc" : "#cbd5e1";
  for (let x = hazard.x; x < hazard.x + hazard.w; x += 9) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, hazard.y + hazard.h);
    ctx.lineTo(x + 4, hazard.y);
    ctx.lineTo(x + 8, hazard.y + hazard.h);
    ctx.fill();
  }
}

export function drawJumpPad(ctx: CanvasRenderingContext2D, pad: JumpPad, time: number) {
  const glow = Math.sin(time * 0.15) > 0 ? "#67e8f9" : "#22d3ee";
  px(ctx, pad.x, pad.y, pad.w, 6, "#164e63");
  px(ctx, pad.x + 3, pad.y - 2, pad.w - 6, 3, glow);
  for (let x = pad.x + 6; x < pad.x + pad.w - 3; x += 9) px(ctx, x, pad.y, 3, 3, "#ecfeff");
}

export function drawWorldDecoration(ctx: CanvasRenderingContext2D, d: Decoration, time: number) {
  if (d.type === "house") {
    const walls = d.variant === 1 ? "#8b5e3c" : d.variant === 2 ? "#6f5b45" : "#9a6846";
    px(ctx, d.x, d.y + 35, d.w, d.h - 35, walls);
    ctx.fillStyle = d.variant === 2 ? "#3f2c42" : "#5b2732";
    ctx.beginPath(); ctx.moveTo(d.x - 12, d.y + 42); ctx.lineTo(d.x + d.w / 2, d.y - 18); ctx.lineTo(d.x + d.w + 12, d.y + 42); ctx.fill();
    px(ctx, d.x + d.w * 0.42, d.y + d.h - 58, 34, 58, "#3b271d");
    for (const wx of [d.x + 35, d.x + d.w - 65]) {
      px(ctx, wx, d.y + 62, 30, 28, "#422006"); px(ctx, wx + 4, d.y + 66, 22, 20, "#fde68a");
      px(ctx, wx + 14, d.y + 66, 2, 20, "#78350f"); px(ctx, wx + 4, d.y + 75, 22, 2, "#78350f");
    }
    px(ctx, d.x + d.w - 55, d.y - 5, 24, 55, "#4b342b");
  } else if (d.type === "tree") {
    px(ctx, d.x + d.w * 0.42, d.y + d.h * 0.45, d.w * 0.18, d.h * 0.55, "#4a2c1b");
    for (const [ox, oy, s] of [[0, 22, .65], [20, 0, .72], [38, 26, .62], [13, 42, .7]] as const) {
      ctx.fillStyle = d.variant === 2 ? "#1f6b55" : "#285f3f"; ctx.beginPath(); ctx.arc(d.x + ox + 12, d.y + oy + 12, d.w * s / 2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (d.type === "windmill") {
    px(ctx, d.x + 42, d.y + 55, 42, d.h - 55, "#806047"); px(ctx, d.x + 50, d.y + 80, 26, d.h - 80, "#a17a56");
    const cx = d.x + 63, cy = d.y + 58; ctx.save(); ctx.translate(cx, cy); ctx.rotate(time * 0.008);
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); px(ctx, 4, -4, 72, 8, "#d6c39b"); px(ctx, 18, -7, 48, 3, "#78583d"); }
    ctx.restore(); rpx(ctx, cx - 9, cy - 9, 18, 18, "#573a29", 5);
  } else if (d.type === "billboard") {
    px(ctx, d.x + 25, d.y + d.h - 8, 8, 100, "#273449"); px(ctx, d.x + d.w - 33, d.y + d.h - 8, 8, 100, "#273449");
    px(ctx, d.x, d.y, d.w, d.h, "#111827"); px(ctx, d.x + 5, d.y + 5, d.w - 10, d.h - 10, d.variant ? "#7e22ce" : "#0e7490");
    ctx.font = "bold 18px monospace"; ctx.textAlign = "center"; ctx.fillStyle = "#fef08a"; ctx.fillText(d.variant ? "NIGHT RUN" : "WILD TAILS", d.x + d.w / 2, d.y + d.h / 2 + 6);
  } else if (d.type === "antenna") {
    px(ctx, d.x + d.w / 2 - 3, d.y, 6, d.h, "#64748b");
    for (let y = d.y + 20; y < d.y + d.h; y += 26) px(ctx, d.x + 10, y, d.w - 20, 3, "#475569");
    ctx.fillStyle = Math.sin(time * .12) > 0 ? "#ef4444" : "#7f1d1d"; ctx.beginPath(); ctx.arc(d.x + d.w / 2, d.y, 6, 0, Math.PI * 2); ctx.fill();
  } else if (d.type === "crane") {
    px(ctx, d.x, d.y, 14, d.h, "#eab308"); px(ctx, d.x, d.y, d.w, 12, "#facc15");
    for (let y = d.y + 20; y < d.y + d.h; y += 35) { px(ctx, d.x, y, 65, 4, "#854d0e"); }
    px(ctx, d.x + d.w - 35, d.y + 10, 3, 120, "#a16207"); px(ctx, d.x + d.w - 44, d.y + 125, 22, 12, "#78350f");
  } else if (d.type === "pipe") {
    px(ctx, d.x, d.y + 45, 38, d.h - 45, "#57534e"); px(ctx, d.x, d.y + 35, d.w, 28, "#78716c"); px(ctx, d.x + d.w - 42, d.y + 35, 42, d.h - 35, "#44403c");
    for (let x = d.x + 15; x < d.x + d.w; x += 55) px(ctx, x, d.y + 31, 8, 36, "#292524");
  } else if (d.type === "gear") {
    const cx = d.x + d.w / 2, cy = d.y + d.h * .62, radius = Math.min(d.w, d.h) * .28; ctx.save(); ctx.translate(cx, cy); ctx.rotate(time * .003 * (d.variant === 2 ? -1 : 1));
    ctx.fillStyle = "#57534e"; for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); px(ctx, radius - 4, -8, 20, 16, "#78716c"); }
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#1c1917"; ctx.beginPath(); ctx.arc(0, 0, radius * .38, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  } else if (d.type === "crystal") {
    const color = d.variant === 1 ? "#a78bfa" : d.variant === 2 ? "#f0abfc" : "#67e8f9"; ctx.globalAlpha = .25; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(d.x, d.y, 28, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(d.x, d.y - d.h); ctx.lineTo(d.x + d.w / 2, d.y - 8); ctx.lineTo(d.x, d.y); ctx.lineTo(d.x - d.w / 2, d.y - 8); ctx.fill();
  } else if (d.type === "island") {
    ctx.fillStyle = "#26374f"; ctx.beginPath(); ctx.moveTo(d.x, d.y + 5); ctx.lineTo(d.x + d.w, d.y + 5); ctx.lineTo(d.x + d.w * .65, d.y + d.h + 85); ctx.lineTo(d.x + d.w * .42, d.y + d.h + 115); ctx.lineTo(d.x + d.w * .2, d.y + d.h + 60); ctx.fill();
    px(ctx, d.x, d.y, d.w, 8, "#38bdf8");
  }
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = PAL.cloud;
  px(ctx, x, y, 30, 8, PAL.cloud);
  px(ctx, x + 4, y - 4, 22, 8, PAL.cloud);
  px(ctx, x + 8, y - 8, 14, 6, PAL.cloudLight);
  px(ctx, x + 2, y + 4, 34, 4, PAL.cloud);
}

export function drawBullet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vx: number,
  vy: number,
  color: string
) {
  const ang = Math.atan2(vy, vx);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  // tracer
  ctx.globalAlpha = 0.5;
  px(ctx, -8, -1, 8, 2, color);
  ctx.globalAlpha = 1;
  px(ctx, -2, -1, 4, 2, "#ffffff");
  px(ctx, 0, -1, 3, 2, color);
  ctx.restore();
}

export function drawParticle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha: number
) {
  ctx.globalAlpha = alpha;
  px(ctx, x - size / 2, y - size / 2, size, size, color);
  ctx.globalAlpha = 1;
}

export function drawHealthBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pct: number
) {
  px(ctx, x - 1, y - 1, w + 2, h + 2, "#000000");
  px(ctx, x, y, w, h, PAL.hpBack);
  let col = PAL.hpFront;
  if (pct < 0.33) col = PAL.hpLow;
  else if (pct < 0.66) col = PAL.hpMid;
  px(ctx, x, y, Math.max(0, w * pct), h, col);
}
