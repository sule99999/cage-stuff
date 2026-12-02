import type { CritterVis, Floater, GuestMood, Particle, Rect, View } from "./types";
import { critterFrame, poseFromVis, spritesReady, spritesSettled } from "./sprites";

type Ctx = CanvasRenderingContext2D;

const INK = "#3d2918";
const CREAM = "#fff6e4";
const WOOD = "#e0a04a";
const WOOD_D = "#a56a2c";
const WOOD_E = "#5a3314";
const BERRY = "#e23d5b";
const CHICK = "#ffd23f";
const CHICK_L = "#fff3b0";
const CHICK_D = "#f09a18";
const RAB = "#fff8f4";
const RAB_D = "#f4c9d4";
const EAR = "#ff8fb3";

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, rad);
}

function ink(ctx: Ctx, w = 3.2) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = w;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
}

function fillStroke(ctx: Ctx, w = 3.2) {
  ctx.fill();
  ink(ctx, w);
  ctx.stroke();
}

function text(ctx: Ctx, s: string, x: number, y: number, size: number, fill: string, stroke?: string, weight = 400) {
  ctx.font = `${weight} ${size}px "ZCOOL KuaiLe", "WenQuanYi Zen Hei", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (stroke) {
    ink(ctx, Math.max(3, size * 0.16));
    ctx.strokeStyle = stroke;
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = fill;
  ctx.fillText(s, x, y);
}

function starPath(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.46;
    const px = x + Math.cos(ang) * rad;
    const py = y + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function eye(ctx: Ctx, x: number, y: number, r: number, v: CritterVis, mood: CritterVis["mood"]) {
  if (mood === "happy") {
    ink(ctx, 3);
    ctx.beginPath();
    ctx.arc(x, y + r * 0.15, r * 0.85, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  const shut = mood === "dizzy" ? 0.15 : v.blink;
  ctx.scale(1, Math.max(0.12, 1 - shut * 0.92));
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 1.05, 0, 0, Math.PI * 2);
  fillStroke(ctx, 2.4);
  if (mood === "dizzy") {
    ink(ctx, 2);
    ctx.beginPath();
    for (let a = 0.4; a < 8; a += 0.45) {
      const rr0 = a * r * 0.09;
      const px = Math.cos(a + v.breath) * rr0;
      const py = Math.sin(a + v.breath) * rr0;
      if (a === 0.4) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else {
    const p = mood === "worry" ? r * 0.15 : v.pupil * r * 0.35;
    ctx.fillStyle = "#24180f";
    ctx.beginPath();
    ctx.arc(p, r * 0.12, r * (mood === "wow" ? 0.42 : 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(p + r * 0.22, -r * 0.28, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p - r * 0.18, r * 0.28, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (mood === "worry" || mood === "mad") {
    ink(ctx, 2.4);
    ctx.beginPath();
    const lift = mood === "mad" ? 0.2 : -0.35;
    ctx.moveTo(x - r * 1.1, y - r * 1.15);
    ctx.quadraticCurveTo(x, y - r * (1.45 + lift), x + r * 1.05, y - r * 1.05);
    ctx.stroke();
  }
}

function beak(ctx: Ctx, open: number) {
  ctx.fillStyle = "#ff8a1c";
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.lineTo(16, 3 + open * 2);
  ctx.lineTo(0, 7 + open * 5);
  ctx.closePath();
  fillStroke(ctx, 2.4);
  if (open > 0.25) {
    ctx.fillStyle = "#e85a48";
    ctx.beginPath();
    ctx.ellipse(6, 5, 4, 2 + open * 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function leg(ctx: Ctx, x: number, y: number, rot: number, rabbit: boolean, kick: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (rabbit) {
    ctx.fillStyle = RAB;
    rr(ctx, -6, 0, 12, 16 + kick * 10, 6);
    fillStroke(ctx, 2.4);
    ctx.fillStyle = EAR;
    ctx.beginPath();
    ctx.ellipse(0, 16 + kick * 10, 8, 5, 0, 0, Math.PI * 2);
    fillStroke(ctx, 2);
  } else {
    ctx.strokeStyle = "#ff8a1c";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 16);
    ctx.stroke();
    ink(ctx, 2);
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(-6, 18);
    ctx.lineTo(0, 14);
    ctx.lineTo(7, 19);
    ctx.moveTo(0, 14);
    ctx.lineTo(2, 21);
    ctx.stroke();
  }
  ctx.restore();
}

const SPRITE_H = 132;
const SPRITE_BOTTOM = 56;

function paintSprite(
  ctx: Ctx,
  img: HTMLImageElement,
  clip: "all" | "body" | "nofeet" | "mid" | "head" | "feet",
) {
  const ih = SPRITE_H;
  const iw = SPRITE_H * (img.width / img.height);
  const bottom = SPRITE_BOTTOM;
  const top = bottom - ih;
  ctx.save();
  if (clip !== "all") {
    ctx.beginPath();
    if (clip === "body") ctx.rect(-iw, top + ih * 0.36, iw * 2, ih);
    else if (clip === "nofeet") ctx.rect(-iw, top - 8, iw * 2, ih * 0.78);
    else if (clip === "mid") ctx.rect(-iw, top + ih * 0.34, iw * 2, ih * 0.42);
    else if (clip === "head") ctx.rect(-iw, top - 12, iw * 2, ih * 0.5);
    else ctx.rect(-iw, top + ih * 0.7, iw * 2, ih * 0.36);
    ctx.clip();
  }
  ctx.drawImage(img, -iw / 2, top, iw, ih);
  ctx.restore();
}

function drawSpriteCritter(ctx: Ctx, v: CritterVis, sc: number, face: number, sqx: number, sqy: number, alpha: number) {
  const pose = poseFromVis(v);
  const chick = critterFrame("c", pose);
  const rab = critterFrame("r", pose);
  if (!chick || !rab) return false;
  const look = Math.max(0, Math.min(1, v.look));
  const clip = v.headHide && v.feetHide ? "mid" : v.headHide ? "body" : v.feetHide ? "nofeet" : "all";
  ctx.save();
  ctx.globalAlpha *= alpha;
  const breath = 1 + Math.sin(v.breath) * 0.028;
  ctx.scale(face * sqx * breath, sqy / breath ** 0.45);
  ctx.scale(sc, sc);
  if (v.glow > 0.05) {
    ctx.shadowColor = `rgba(255, 210, 70, ${0.35 + v.glow * 0.5})`;
    ctx.shadowBlur = 16;
  }
  if (look < 0.985) {
    ctx.save();
    ctx.globalAlpha *= 1 - look;
    paintSprite(ctx, chick, clip);
    ctx.restore();
  }
  if (look > 0.015) {
    ctx.save();
    ctx.globalAlpha *= look;
    paintSprite(ctx, rab, clip);
    ctx.restore();
  }
  ctx.restore();
  return true;
}

export function drawCritter(ctx: Ctx, v: CritterVis, sc: number, face = 1, sqx = 1, sqy = 1, alpha = 1) {
  if (spritesReady()) {
    drawSpriteCritter(ctx, v, sc, face, sqx, sqy, alpha);
    return;
  }
  if (!spritesSettled()) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.scale(face * sc * sqx, sc * sqy);
  const look = v.look;
  const breath = 1 + Math.sin(v.breath) * 0.035;
  const chick = 1 - look;
  ctx.scale(breath, 1 / breath ** 0.5);

  if (!v.feetHide) {
    const k = v.kick;
    if (chick > 0.15) {
      ctx.save();
      ctx.globalAlpha *= chick;
      leg(ctx, -10, 18, -0.15 + k * 0.5, false, 0);
      leg(ctx, 8, 18, 0.2 - k * 0.5, false, 0);
      ctx.restore();
    }
    if (look > 0.35) {
      ctx.save();
      ctx.globalAlpha *= Math.min(1, look);
      leg(ctx, -16, 16, 0.5 + k, true, v.feetExtend);
      leg(ctx, 14, 16, -0.2 - k, true, v.feetExtend);
      ctx.restore();
    }
  }

  if (look > 0.2) {
    ctx.globalAlpha *= Math.min(1, look);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(-24, 2, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-20, 6, 6, 0, Math.PI * 2);
    fillStroke(ctx, 2.2);
    ctx.globalAlpha = alpha;
  }

  const mid = mix(CHICK, RAB, look);
  const lite = mix(CHICK_L, "#ffffff", look);
  const deep = mix(CHICK_D, RAB_D, look);
  const g = ctx.createRadialGradient(-10, -6, 4, 0, 6, 36);
  g.addColorStop(0, lite);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, deep);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 6, 28 + look * 6, 22 + look * 2, 0, 0, Math.PI * 2);
  fillStroke(ctx, 3.4);
  ctx.fillStyle = mix("#ffe28a", "#fff", look);
  ctx.globalAlpha = 0.85 * alpha;
  ctx.beginPath();
  ctx.ellipse(-2, 14, 14, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha;

  ctx.save();
  ctx.translate(-4, 6);
  ctx.rotate(-0.4 + v.flap);
  ctx.fillStyle = deep;
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 9, 0, 0, Math.PI * 2);
  fillStroke(ctx, 2.6);
  ctx.restore();

  if (chick > 0.05 && !v.headHide) {
    ctx.globalAlpha *= chick;
    ctx.fillStyle = CHICK_D;
    ctx.beginPath();
    ctx.ellipse(-22, 4, 8, 6, -0.6, 0, Math.PI * 2);
    ctx.ellipse(-24, 12, 6, 5, 0.4, 0, Math.PI * 2);
    fillStroke(ctx, 2.2);
    ctx.globalAlpha = alpha;
  }

  if (!v.headHide) drawHead(ctx, v, look, alpha);

  if (v.glow > 0.05) {
    ctx.globalAlpha = 0.35 * v.glow * (0.6 + 0.4 * Math.sin(v.breath * 2));
    ctx.strokeStyle = "#ffe56a";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(4, 0, 40, 46, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = alpha;
  }
  ctx.restore();
}

function drawHead(ctx: Ctx, v: CritterVis, look: number, alpha: number, centered = false) {
  const peck = v.peck * 5;
  ctx.save();
  ctx.translate(centered ? 0 : 16, (centered ? 0 : -18) + peck);
  const chick = 1 - look;
  if (chick > 0.04) {
    ctx.globalAlpha = alpha * chick;
    ctx.fillStyle = "#ff4d6a";
    ctx.beginPath();
    ctx.arc(-2, -16, 6, 0, Math.PI * 2);
    ctx.arc(6, -18, 7, 0, Math.PI * 2);
    ctx.arc(13, -14, 5, 0, Math.PI * 2);
    fillStroke(ctx, 2.2);
    ctx.globalAlpha = alpha;
  }
  if (look > 0.05) {
    ctx.save();
    ctx.globalAlpha = alpha * Math.min(1, look * 1.2);
    ear(ctx, -6, -10, -0.35 + v.earL, look);
    ear(ctx, 8, -12, 0.25 + v.earR, look);
    ctx.restore();
    ctx.globalAlpha = alpha;
  }
  const g = ctx.createRadialGradient(-4, -6, 2, 0, 0, 20);
  g.addColorStop(0, mix("#fff6c2", "#ffffff", look));
  g.addColorStop(1, mix(CHICK, RAB, look));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 2, 16 + look, 15, 0, 0, Math.PI * 2);
  fillStroke(ctx, 3.2);
  ctx.globalAlpha = 0.55 * alpha;
  ctx.fillStyle = "#ff8aa8";
  ctx.beginPath();
  ctx.ellipse(-8, 8, 4.5, 2.6, 0, 0, Math.PI * 2);
  ctx.ellipse(9, 7, 4.2, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha;
  eye(ctx, 6, -1, 6.2, v, v.mood);
  if (chick > 0.2) {
    ctx.globalAlpha = alpha * chick;
    ctx.save();
    ctx.translate(12, 2);
    beak(ctx, v.beak);
    ctx.restore();
    ctx.fillStyle = "#ff4d6a";
    ctx.beginPath();
    ctx.ellipse(8, 10, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
  }
  if (look > 0.25) {
    ctx.globalAlpha = alpha * look;
    ctx.fillStyle = EAR;
    ctx.beginPath();
    ctx.moveTo(2, 6);
    ctx.lineTo(8, 8);
    ctx.lineTo(5, 12);
    ctx.closePath();
    fillStroke(ctx, 2);
    if (v.mood === "happy" || v.beak > 0.4) {
      ctx.fillStyle = "#fff";
      rr(ctx, 6, 8, 3, 5, 1);
      rr(ctx, 10, 8, 3, 5, 1);
      ctx.fill();
    }
    ctx.globalAlpha = alpha;
  }
  ctx.restore();
}

function ear(ctx: Ctx, x: number, y: number, rot: number, look: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const h = 16 + look * 22;
  ctx.fillStyle = RAB;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.45, 7, h * 0.55, 0, 0, Math.PI * 2);
  fillStroke(ctx, 2.6);
  ctx.fillStyle = EAR;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.38, 3.4, h * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function mix(a: string, b: string, t: number) {
  const pa = hex(a);
  const pb = hex(b);
  const u = Math.max(0, Math.min(1, t));
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * u));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

function hex(s: string) {
  const h = s.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function cloud(ctx: Ctx, x: number, y: number, s: number) {
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.beginPath();
  ctx.ellipse(x, y, 26 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 22 * s, y + 4 * s, 20 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 20 * s, y + 6 * s, 16 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function background(ctx: Ctx, v: View) {
  const { vw, vh, time } = v;
  const pad = Math.max(vw, vh);
  const sky = ctx.createLinearGradient(0, -pad * 0.35, 0, vh);
  sky.addColorStop(0, "#8fd4f5");
  sky.addColorStop(0.45, "#d9f4ff");
  sky.addColorStop(0.72, "#e7f8cf");
  sky.addColorStop(1, "#c9853a");
  ctx.fillStyle = sky;
  ctx.fillRect(-pad, -pad, vw + pad * 2, vh + pad * 2);

  const sunX = vw * 0.82;
  const sunY = 74;
  const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 70);
  sg.addColorStop(0, "#fff6c8");
  sg.addColorStop(0.4, "#ffe08a");
  sg.addColorStop(1, "rgba(255,224,138,0)");
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 70, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe9a0";
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fill();

  cloud(ctx, (time * 18) % (vw + 160) - 80, 78, 1);
  cloud(ctx, ((time * 12) % (vw + 200)) - 40, 120, 0.7);
  cloud(ctx, vw * 0.3 + Math.sin(time * 0.3) * 10, 58, 0.85);

  ctx.fillStyle = "#b7e39a";
  ctx.beginPath();
  ctx.ellipse(vw * 0.2, vh * 0.42, vw * 0.85, 90, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#8ecf7a";
  ctx.beginPath();
  ctx.ellipse(vw * 0.72, vh * 0.46, vw * 0.8, 80, 0, 0, Math.PI * 2);
  ctx.fill();

  if (vw > 520) {
    barn(ctx, vw * 0.16, vh * 0.38);
    barn(ctx, vw * 0.86, vh * 0.4);
  }

  const cage = v.cage;
  const awningY = Math.max(28, cage.y - cage.h / 2 - 92);
  bunting(ctx, 10, awningY - 8, vw - 10, time);

  const lip = cage.y + (cage.h / 2) * cage.sy - 18;
  const wood = ctx.createLinearGradient(0, lip, 0, vh);
  wood.addColorStop(0, "#f0c27a");
  wood.addColorStop(0.08, "#e7b15a");
  wood.addColorStop(1, "#b87432");
  ctx.fillStyle = wood;
  ctx.fillRect(-pad, lip, vw + pad * 2, vh + pad - lip);
  ctx.strokeStyle = "rgba(90,51,20,0.18)";
  ctx.lineWidth = 2;
  for (let x = -pad; x < vw + pad; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, lip + 8);
    ctx.lineTo(x + 8, vh);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,246,228,0.35)";
  ctx.fillRect(-pad, lip, vw + pad * 2, 8);
  ink(ctx, 3);
  ctx.beginPath();
  ctx.moveTo(-pad, lip);
  ctx.lineTo(vw + pad, lip);
  ctx.stroke();
}

function barn(ctx: Ctx, x: number, y: number) {
  ctx.fillStyle = "#e36a5d";
  ctx.beginPath();
  ctx.moveTo(x, y + 8);
  ctx.lineTo(x + 28, y - 18);
  ctx.lineTo(x + 56, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f4d2a2";
  rr(ctx, x + 8, y + 8, 40, 28, 4);
  ctx.fill();
  ctx.fillStyle = "#8fd4f5";
  rr(ctx, x + 18, y + 16, 10, 10, 2);
  ctx.fill();
}

function bunting(ctx: Ctx, x0: number, y: number, x1: number, time: number) {
  ink(ctx, 2);
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.quadraticCurveTo((x0 + x1) / 2, y + 16, x1, y);
  ctx.stroke();
  const n = Math.max(6, Math.floor((x1 - x0) / 28));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = x0 + (x1 - x0) * t;
    const yy = y + Math.sin(t * Math.PI) * 16 + Math.sin(time * 2 + i) * 1.5;
    ctx.fillStyle = i % 2 === 0 ? BERRY : CREAM;
    ctx.beginPath();
    ctx.moveTo(x - 8, yy);
    ctx.lineTo(x + 8, yy);
    ctx.lineTo(x, yy + 14);
    ctx.closePath();
    fillStroke(ctx, 1.6);
  }
}

function bolt(ctx: Ctx, x: number, y: number) {
  ctx.fillStyle = "#d5dde4";
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  fillStroke(ctx, 2);
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(x - 1.4, y - 1.4, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawCage(ctx: Ctx, v: View) {
  const c = v.cage;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.rot);
  ctx.scale(c.sx, c.sy);
  const w = c.w;
  const h = c.h;
  const x = -w / 2;
  const y = -h / 2;

  ctx.fillStyle = "rgba(90,51,20,0.18)";
  ctx.beginPath();
  ctx.ellipse(0, h * 0.48, w * 0.42, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  const back = ctx.createLinearGradient(0, y, 0, y + h);
  back.addColorStop(0, "#f8e2b4");
  back.addColorStop(0.7, "#f0cc86");
  back.addColorStop(1, "#e2b15c");
  ctx.fillStyle = back;
  rr(ctx, x + 10, y + 10, w - 20, h - 20, 22);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  rr(ctx, x + 18, y + 16, w * 0.36, h * 0.22, 12);
  ctx.fill();

  ctx.fillStyle = "#e7c56a";
  ctx.beginPath();
  ctx.ellipse(0, h * 0.28, w * 0.36, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  if (c.shove > 0.08) {
    ctx.save();
    ctx.globalAlpha = 0.28 * c.shove;
    ctx.fillStyle = "#fff1b0";
    ctx.beginPath();
    ctx.ellipse(c.nudge * w * 0.22, -h * 0.3, 46, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = "rgba(90,51,20,0.25)";
  ctx.lineWidth = 2;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 16, h * 0.22);
    ctx.quadraticCurveTo(i * 16 + 6, h * 0.3, i * 14, h * 0.36);
    ctx.stroke();
  }

  for (const a of v.animals) {
    ctx.save();
    ctx.translate(a.xLocal, a.yLocal);
    ctx.rotate(a.rot);
    drawCritter(ctx, a.vis, a.scale, a.face, a.sqx, a.sqy, a.alpha);
    ctx.restore();
  }

  if (v.drag?.inside) {
    const d = v.drag.depth;
    const sc = 0.82 - d * 0.06;
    ctx.save();
    ctx.translate(v.drag.lx, v.drag.ly);
    drawCritter(
      ctx,
      trayVis(v, v.drag.kind === "r" ? 1 : 0),
      sc,
      v.drag.lx < 0 ? 1 : -1,
      1 + d * 0.16,
      Math.max(0.78, 1 - d * 0.14),
      1,
    );
    ctx.restore();
  }

  const top = y + 16;
  const bot = y + h - 18;
  const innerL = x + 26;
  const innerR = x + w - 26;
  for (let i = 0; i < 7; i++) {
    if (c.crack > 0.85 && (i === 1 || i === 5)) continue;
    const t = (i + 0.5) / 7;
    const bx = innerL + (innerR - innerL) * t;
    const lidTop = top + c.lid * 22;
    const wob = Math.sin(v.time * 3.2 + i * 1.3) * (1.5 + c.bulge * 7);
    const out = c.bulge * 14 * Math.sin((i - 3) * 0.55);
    const inn = c.squeeze * 16;
    const along = t * 2 - 1;
    const near = Math.max(0, 1 - Math.abs(along - c.nudge) * 2.3);
    const hand = c.shove * 28 * near;
    ctx.beginPath();
    ctx.moveTo(bx, lidTop);
    ctx.quadraticCurveTo(bx + wob + out - inn + hand, (lidTop + bot) / 2, bx + wob * 0.25, bot);
    ctx.strokeStyle = "#c9843c";
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,236,196,0.8)";
    ctx.lineWidth = 3;
    ctx.stroke();
    ink(ctx, 2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.lineWidth = 14;
  ctx.strokeStyle = WOOD_D;
  rr(ctx, x + 6, y + 6, w - 12, h - 12, 26);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.strokeStyle = WOOD;
  rr(ctx, x + 12, y + 12, w - 24, h - 24, 22);
  ctx.stroke();
  ink(ctx, 4);
  rr(ctx, x + 6, y + 6, w - 12, h - 12, 26);
  ctx.stroke();

  bolt(ctx, x + 22, y + 22);
  bolt(ctx, x + w - 22, y + 22);
  bolt(ctx, x + 22, y + h - 22);
  bolt(ctx, x + w - 22, y + h - 22);

  ctx.save();
  ctx.translate(0, c.lid * 20);
  ctx.fillStyle = "#e7b56a";
  rr(ctx, x + 28, y + 10, w - 56, 20, 8);
  fillStroke(ctx, 2.4);
  ctx.fillStyle = "#d7dde3";
  rr(ctx, -16, y - 2, 32, 16, 5);
  fillStroke(ctx, 2);
  ctx.restore();

  if (c.crack > 0.02) cracks(ctx, w, h, c.crack, v.time);

  for (const a of v.animals) {
    if (!a.poke) continue;
    drawPoke(ctx, a, w, h, v.time);
  }
  ctx.restore();
}

function cracks(ctx: Ctx, w: number, h: number, amt: number, time: number) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, amt + 0.2);
  ctx.strokeStyle = "rgba(255,248,230,0.9)";
  ctx.lineWidth = 2;
  const lines = [
    [-w * 0.3, -h * 0.2, -w * 0.12, -h * 0.02, -w * 0.22, h * 0.16],
    [w * 0.18, -h * 0.28, w * 0.28, 0, w * 0.12, h * 0.18],
    [0, -h * 0.34, 10, -h * 0.1, -6, h * 0.05],
  ];
  lines.forEach((ln, i) => {
    if (amt < (i + 1) * 0.25) return;
    ctx.beginPath();
    ctx.moveTo(ln[0], ln[1] + Math.sin(time * 20 + i) * amt);
    ctx.lineTo(ln[2], ln[3]);
    ctx.lineTo(ln[4], ln[5]);
    ctx.stroke();
  });
  ctx.restore();
}

function drawSpritePoke(ctx: Ctx, a: View["animals"][number], w: number, h: number, time: number) {
  const pose = poseFromVis(a.vis);
  const chick = critterFrame("c", pose);
  const rab = critterFrame("r", pose);
  if (!chick || !rab) return false;
  const look = Math.max(0, Math.min(1, a.vis.look));
  const mix = (clip: "head" | "feet") => {
    if (look < 0.985) {
      ctx.save();
      ctx.globalAlpha *= 1 - look;
      paintSprite(ctx, chick, clip);
      ctx.restore();
    }
    if (look > 0.015) {
      ctx.save();
      ctx.globalAlpha *= look;
      paintSprite(ctx, rab, clip);
      ctx.restore();
    }
  };
  if (a.poke === "head" || a.poke === "both") {
    const head = pokeHeadPoint(w, h, a.xLocal);
    const bob = Math.sin(time * 14 + head.x) * 3;
    ctx.save();
    ctx.translate(head.x, head.y + bob + 26);
    ctx.rotate(Math.sin(time * 10 + head.x) * 0.08);
    ctx.scale(a.face * a.scale * 1.22, a.scale * 1.22);
    mix("head");
    ctx.restore();
  }
  if (a.poke === "both") {
    const foot = pokeFeetPoint(w, h, a.xLocal);
    const k = Math.sin(time * 16 + a.xLocal) * 5;
    ctx.save();
    ctx.translate(foot.x, foot.y + k - 28);
    ctx.scale(a.face * a.scale * 1.15, a.scale * 1.15);
    mix("feet");
    ctx.restore();
  }
  return true;
}

function drawPoke(ctx: Ctx, a: View["animals"][number], w: number, h: number, time: number) {
  if (spritesReady() && drawSpritePoke(ctx, a, w, h, time)) return;
  if (!spritesSettled()) return;
  const head = pokeHeadPoint(w, h, a.xLocal);
  if (a.poke === "head" || a.poke === "both") {
    const bob = Math.sin(time * 14 + head.x) * 3;
    ctx.save();
    ctx.translate(head.x, head.y + bob);
    ctx.rotate(Math.sin(time * 16 + head.x) * 0.2);
    ctx.scale(a.face * a.scale * 1.25, a.scale * 1.25);
    const vis = { ...a.vis, headHide: false, feetHide: true, glow: 0 };
    drawHead(ctx, vis, vis.look, 1, true);
    ctx.restore();
  }
  if (a.poke === "both") {
    const foot = pokeFeetPoint(w, h, a.xLocal);
    const k = 0.55 + 0.45 * Math.sin(time * 16 + a.xLocal);
    for (const side of [-1, 1]) {
      leg(ctx, foot.x + side * 14, foot.y - 6, side * (0.35 + k * 0.35), true, 0.5 + k);
      leg(ctx, foot.x + side * 28, foot.y + 2, side * (0.8 + k * 0.25), true, 0.8 + k);
    }
  }
}

function drawGuest(ctx: Ctx, v: View, part: "body" | "head" | "all" = "all") {
  const g = v.guest;
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.rotate(g.rot);
  const mood = g.mood;
  const bob = Math.sin(v.time * 2.2) * 2;
  ctx.translate(0, bob);

  if (part !== "head") {
  arm(ctx, -28, 18, mood === "lift" ? -2.4 : mood === "fall" ? -0.4 : -0.9, mood);
  arm(ctx, 28, 18, mood === "lift" ? 2.4 : mood === "fall" ? 0.2 : 0.9, mood);

  ctx.fillStyle = "#6fbf73";
  rr(ctx, -26, 16, 52, 46, 16);
  fillStroke(ctx, 3);
  ctx.fillStyle = "#f0c14a";
  rr(ctx, -22, 48, 16, 22, 6);
  rr(ctx, 6, 48, 16, 22, 6);
  ctx.fill();
  ink(ctx, 2.4);
  rr(ctx, -22, 48, 16, 22, 6);
  ctx.stroke();
  rr(ctx, 6, 48, 16, 22, 6);
  ctx.stroke();

  ctx.save();
  ctx.translate(0, -8);
  ctx.rotate(Math.sin(v.time * 3) * 0.04);
  ctx.fillStyle = BERRY;
  ctx.beginPath();
  ctx.moveTo(-16, 8);
  ctx.quadraticCurveTo(0, 28, 16, 8);
  ctx.quadraticCurveTo(0, 16, -16, 8);
  ctx.fill();
  ink(ctx, 2);
  ctx.stroke();
  ctx.restore();
  }

  if (part !== "body") {
  const headY = -18;
  const hg = ctx.createRadialGradient(-8, headY - 10, 4, 0, headY, 34);
  hg.addColorStop(0, "#ffe0c4");
  hg.addColorStop(1, "#f5c096");
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(0, headY, 30, 0, Math.PI * 2);
  fillStroke(ctx, 3.4);

  ctx.globalAlpha = 0.45;
  ctx.fillStyle = "#ff8aa8";
  ctx.beginPath();
  ctx.ellipse(-16, headY + 8, 7, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(16, headY + 8, 7, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  guestEyes(ctx, headY, mood, g.blink, g.look, v.time);
  guestMouth(ctx, headY, mood);

  ctx.fillStyle = "#f0c14a";
  ctx.beginPath();
  ctx.ellipse(0, headY - 24, 34, 10, 0, 0, Math.PI * 2);
  fillStroke(ctx, 3);
  ctx.beginPath();
  ctx.ellipse(0, headY - 36, 18, 14, 0, 0, Math.PI * 2);
  fillStroke(ctx, 3);
  ctx.fillStyle = BERRY;
  rr(ctx, -16, headY - 34, 32, 6, 3);
  ctx.fill();

  if (mood === "calc") calculator(ctx, 36, 8);
  if (mood === "worry" || mood === "shock") {
    ctx.fillStyle = "#8fd4f5";
    ctx.beginPath();
    ctx.ellipse(28, headY - 6 + Math.sin(v.time * 8) * 2, 4, 6, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  }
  ctx.restore();
}

function arm(ctx: Ctx, x: number, y: number, rot: number, mood: GuestMood) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = "#f5c096";
  rr(ctx, -7, 0, 14, mood === "lift" ? 28 : 34, 7);
  fillStroke(ctx, 2.6);
  ctx.beginPath();
  ctx.arc(0, 34, 8, 0, Math.PI * 2);
  fillStroke(ctx, 2.4);
  ctx.restore();
}

function guestEyes(ctx: Ctx, y: number, mood: GuestMood, blink: number, look: number, time: number) {
  const shut = blink > 0.55 || mood === "love" || mood === "lift";
  const dx = mood === "side" ? 5 : look * 3;
  for (const s of [-1, 1]) {
    const x = s * 12 + dx;
    if (shut) {
      ink(ctx, 3);
      ctx.beginPath();
      ctx.arc(x, y - 2, 8, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else if (mood === "fall") {
      ink(ctx, 3);
      ctx.beginPath();
      for (let a = 0.2; a < 7; a += 0.5) {
        const rr0 = a * 0.9;
        const px = x + Math.cos(a + time * 6) * rr0;
        const py = y + Math.sin(a + time * 6) * rr0;
        if (a === 0.2) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else {
      ctx.save();
      ctx.translate(x, y - 2);
      const lid = mood === "calc" ? 0.45 : mood === "side" && s > 0 ? 0.35 : 0;
      ctx.scale(1, Math.max(0.2, 1 - lid));
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.ellipse(0, 0, mood === "shock" ? 9 : 7.5, 8.5, 0, 0, Math.PI * 2);
      fillStroke(ctx, 2.4);
      ctx.fillStyle = "#24180f";
      ctx.beginPath();
      ctx.arc(mood === "side" ? 2 : 0, 1, mood === "shock" ? 3 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(2, -2, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  if (mood === "worry" || mood === "shock" || mood === "side") {
    ink(ctx, 2.6);
    ctx.beginPath();
    ctx.moveTo(-22, y - 16);
    ctx.quadraticCurveTo(-12, y - (mood === "side" ? 22 : 12), -4, y - 15);
    ctx.moveTo(22, y - 16);
    ctx.quadraticCurveTo(12, y - (mood === "worry" ? 12 : 22), 4, y - 15);
    ctx.stroke();
  }
}

function guestMouth(ctx: Ctx, y: number, mood: GuestMood) {
  ink(ctx, 2.8);
  ctx.beginPath();
  if (mood === "shock" || mood === "fall") {
    ctx.fillStyle = "#e85a48";
    ctx.ellipse(0, y + 12, 6, mood === "fall" ? 8 : 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    return;
  }
  if (mood === "side" || mood === "calc") {
    ctx.moveTo(-8, y + 12);
    ctx.quadraticCurveTo(0, y + (mood === "side" ? 10 : 12), 10, y + 13);
    ctx.stroke();
    return;
  }
  if (mood === "worry") {
    ctx.moveTo(-8, y + 14);
    ctx.quadraticCurveTo(0, y + 8, 8, y + 14);
    ctx.stroke();
    return;
  }
  ctx.moveTo(-10, y + 10);
  ctx.quadraticCurveTo(0, y + 20, 10, y + 10);
  ctx.stroke();
}

function calculator(ctx: Ctx, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.2);
  ctx.fillStyle = "#5c6b74";
  rr(ctx, -16, -22, 32, 44, 6);
  fillStroke(ctx, 2.4);
  ctx.fillStyle = "#d7f3c8";
  rr(ctx, -12, -18, 24, 12, 3);
  ctx.fill();
  ctx.fillStyle = "#2a2118";
  text(ctx, "?", 0, -12, 12, INK);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = r === 0 && c === 2 ? BERRY : CREAM;
      rr(ctx, -11 + c * 8, -2 + r * 9, 6, 6, 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function platter(ctx: Ctx, r: Rect, hot: number) {
  ctx.save();
  ctx.translate(r.x + r.w / 2, r.y + r.h / 2 + 8);
  ctx.scale(1 + hot * 0.04, 1 - hot * 0.08);
  ctx.fillStyle = "rgba(90,51,20,0.18)";
  ctx.beginPath();
  ctx.ellipse(0, 28, r.w * 0.38, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(0, 10, 0, 36);
  g.addColorStop(0, "#f3d097");
  g.addColorStop(1, "#c4843c");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 30, r.w * 0.4, 12, 0, 0, Math.PI * 2);
  fillStroke(ctx, 2.6);
  ctx.restore();
}

function buttonFace(ctx: Ctx, r: Rect, label: string, down: boolean) {
  ctx.save();
  const y = r.y + (down ? 3 : 0);
  ctx.fillStyle = "rgba(90,51,20,0.25)";
  rr(ctx, r.x, y + 6, r.w, r.h, 18);
  ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + r.h);
  g.addColorStop(0, down ? "#e7b15a" : "#f6d7a0");
  g.addColorStop(1, down ? "#c4843c" : "#e0a04a");
  ctx.fillStyle = g;
  rr(ctx, r.x, y, r.w, r.h, 18);
  fillStroke(ctx, 3.2);
  text(ctx, label, r.x + r.w / 2, y + r.h / 2, 22, CREAM, INK);
  ctx.restore();
}

function ring(ctx: Ctx, r: Rect, p: number) {
  if (p <= 0) return;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(r.w, r.h) * 0.48, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
  ctx.strokeStyle = BERRY;
  ctx.lineWidth = 6;
  ctx.stroke();
}

function drawHud(ctx: Ctx, v: View) {
  const { ui, hud } = v;
  const plaqueW = 168;
  const px = (v.vw - plaqueW) / 2;
  woodPlate(ctx, px, 10, plaqueW, 36);
  text(ctx, "鸡兔塞笼", v.vw / 2, 28, 22, CREAM, INK);

  woodPlate(ctx, ui.mute.x, ui.mute.y, ui.mute.w, ui.mute.h, 14);
  text(ctx, v.muted ? "静" : "声", ui.mute.x + ui.mute.w / 2, ui.mute.y + ui.mute.h / 2, 16, INK);

  text(ctx, `已交 ${hud.cleared} 单`, v.vw - 62, 28, 15, INK);

  const tw = Math.min(300, v.vw - 80);
  const tx = (v.vw - tw) / 2;
  ctx.fillStyle = CREAM;
  rr(ctx, tx, 52, tw, 48, 14);
  ctx.fill();
  ctx.save();
  ctx.shadowColor = "rgba(90,51,20,0.15)";
  ctx.shadowBlur = 0;
  ink(ctx, 2.4);
  rr(ctx, tx, 52, tw, 48, 14);
  ctx.stroke();
  ctx.restore();
  text(ctx, "今日订单", tx + 52, 76, 13, "#8a6244");
  text(ctx, "头", tx + tw * 0.42, 70, 13, "#8a6244");
  text(ctx, String(hud.oh), tx + tw * 0.42, 86, 20, BERRY);
  text(ctx, "脚", tx + tw * 0.72, 70, 13, "#8a6244");
  text(ctx, String(hud.of), tx + tw * 0.72, 86, 20, BERRY);

  if (v.phase === "play" || v.phase === "slow") {
    const py = 108;
    const mid = v.vw / 2;
    pill(ctx, mid - 118, py, `头 ${hud.heads}/${hud.oh}`, countTone(hud.heads, hud.oh));
    pill(ctx, mid + 8, py, `脚 ${hud.feet}/${hud.of}`, countTone(hud.feet, hud.of));
    text(ctx, "转一下互变 · 按笼盖稳住", v.vw / 2, py + 40, 13, "#6a3d18");
  }

  if (hud.timer >= 0 && v.phase === "play") {
    const left = Math.max(0, hud.timer);
    watch(ctx, v.cage.x + v.cage.w * 0.42, v.cage.y - v.cage.h * 0.5 + 8, left, hud.timerHot, v.time);
  }
}

function woodPlate(ctx: Ctx, x: number, y: number, w: number, h: number, rad = 12) {
  ctx.fillStyle = "rgba(61,34,12,0.25)";
  rr(ctx, x, y + 4, w, h, rad);
  ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "#e7b56a");
  g.addColorStop(1, "#b87432");
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, rad);
  fillStroke(ctx, 2.6);
}

function countTone(cur: number, goal: number) {
  if (cur === goal) return "#2f9e5a";
  if (cur > goal) return BERRY;
  return INK;
}

function pill(ctx: Ctx, x: number, y: number, label: string, color: string) {
  ctx.font = `400 16px "ZCOOL KuaiLe", "WenQuanYi Zen Hei", sans-serif`;
  const w = ctx.measureText(label).width + 22;
  ctx.fillStyle = CREAM;
  rr(ctx, x, y, w, 28, 14);
  fillStroke(ctx, 2.2);
  text(ctx, label, x + w / 2, y + 14, 16, color);
}

function watch(ctx: Ctx, x: number, y: number, left: number, hot: boolean, time: number) {
  ctx.save();
  ctx.translate(x, y + (hot ? Math.sin(time * 24) * 2 : 0));
  ctx.fillStyle = hot ? "#ffd0d6" : CREAM;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  fillStroke(ctx, 2.4);
  ink(ctx, 2);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -8);
  ctx.moveTo(0, 0);
  ctx.rotate((1 - Math.min(1, left / 36)) * Math.PI * 2);
  ctx.lineTo(6, 0);
  ctx.stroke();
  ctx.restore();
  text(ctx, `${Math.ceil(left)}`, x, y + 24, 12, hot ? BERRY : INK);
}

function drawParticles(ctx: Ctx, list: Particle[]) {
  for (const p of list) {
    const a = Math.max(0, p.life / p.max);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    if (p.kind === "feather") {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 8 * p.s, 3.2 * p.s, 0, 0, Math.PI * 2);
      fillStroke(ctx, 1.4);
    } else if (p.kind === "dust" || p.kind === "pop") {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, 5 * p.s, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === "star" || p.kind === "spark") {
      ctx.fillStyle = p.color;
      starPath(ctx, 0, 0, 7 * p.s);
      ctx.fill();
    } else if (p.kind === "heart") {
      ctx.fillStyle = "#ff6d8a";
      heart(ctx, 8 * p.s);
      ctx.fill();
    } else if (p.kind === "kernel") {
      ctx.fillStyle = "#ffd36a";
      ctx.beginPath();
      ctx.ellipse(0, 0, 5 * p.s, 7 * p.s, 0, 0, Math.PI * 2);
      fillStroke(ctx, 1.5);
    } else if (p.kind === "bar" || p.kind === "crumb") {
      ctx.fillStyle = p.color;
      rr(ctx, -4 * p.s, -10 * p.s, 8 * p.s, 20 * p.s, 3);
      fillStroke(ctx, 1.6);
    } else if (p.kind === "sweat") {
      ctx.fillStyle = "#8fd4f5";
      ctx.beginPath();
      ctx.ellipse(0, 0, 4, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function heart(ctx: Ctx, s: number) {
  ctx.beginPath();
  ctx.moveTo(0, s * 0.3);
  ctx.bezierCurveTo(-s, -s * 0.2, -s * 0.2, -s, 0, -s * 0.45);
  ctx.bezierCurveTo(s * 0.2, -s, s, -s * 0.2, 0, s * 0.3);
}

function drawFloaters(ctx: Ctx, list: Floater[]) {
  for (const f of list) {
    const p = 1 - f.life / f.max;
    const pop = p < 0.18 ? (p / 0.18) * 1.2 : 1.08 - (p - 0.18) * 0.15;
    ctx.save();
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.translate(f.x, f.y);
    ctx.scale(pop, pop);
    text(ctx, f.text, 0, 0, 28, f.color, INK);
    ctx.restore();
  }
}

function drawHand(ctx: Ctx, x: number, y: number, time: number) {
  const bob = Math.sin(time * 6) * 7;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = "#ffd2b0";
  ctx.beginPath();
  ctx.ellipse(0, 8, 14, 16, 0, 0, Math.PI * 2);
  fillStroke(ctx, 2.6);
  rr(ctx, -6, 16, 12, 22, 6);
  fillStroke(ctx, 2.4);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.beginPath();
  ctx.ellipse(0, 32, 4, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function cardFrame(vw: number, vh: number) {
  const w = Math.min(360, vw - 32);
  const h = 292;
  const x = (vw - w) / 2;
  const y = Math.min(vh * 0.34, vh - h - 24);
  return {
    x,
    y,
    w,
    h,
    next: { x: x + 24, y: y + h - 70, w: w - 48, h: 52 },
  };
}

function drawCard(ctx: Ctx, v: View) {
  const card = v.card;
  if (!card) return;
  const frame = cardFrame(v.vw, v.vh);
  const { x, y, w, h } = frame;
  ctx.fillStyle = "rgba(61, 36, 20, 0.28)";
  ctx.fillRect(0, 0, v.vw, v.vh);
  ctx.fillStyle = "rgba(61,34,12,0.25)";
  rr(ctx, x, y + 8, w, h, 22);
  ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "#fff8ea");
  g.addColorStop(1, "#f3ddb4");
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, 22);
  fillStroke(ctx, 4);

  for (let i = 0; i < 3; i++) {
    const on = i < card.stars && card.age > 0.12 + i * 0.16;
    const cx = v.vw / 2 + (i - 1) * 48;
    const cy = y + 48;
    ctx.save();
    ctx.translate(cx, cy);
    const pop = on ? Math.min(1, (card.age - (0.12 + i * 0.16)) * 6) : 0.85;
    ctx.scale(Math.max(0.2, pop), Math.max(0.2, pop));
    starPath(ctx, 0, 0, 16);
    ctx.fillStyle = on ? "#ffcc33" : "#e4d3b0";
    ctx.fill();
    ink(ctx, 2);
    ctx.stroke();
    ctx.restore();
  }

  text(ctx, card.title, v.vw / 2, y + 92, 32, BERRY, "#fff");
  wrapLine(ctx, card.line, v.vw / 2, y + 132, 16, w - 36);
  if (card.clutch) {
    woodPlate(ctx, v.vw / 2 - 58, y + 156, 116, 26, 12);
    text(ctx, "极限操作", v.vw / 2, y + 169, 14, CREAM, INK);
  }
  if (card.tip > 0) text(ctx, `小费 +${card.tip}`, v.vw / 2, y + (card.clutch ? 198 : 170), 18, "#c47a12");
  else text(ctx, "这单没有小费", v.vw / 2, y + 176, 15, "#8a6244");

  buttonFace(ctx, frame.next, "下一单", false);
}

function wrapLine(ctx: Ctx, s: string, x: number, y: number, size: number, maxW: number) {
  ctx.font = `400 ${size}px "ZCOOL KuaiLe", "WenQuanYi Zen Hei", sans-serif`;
  if (ctx.measureText(s).width <= maxW) {
    text(ctx, s, x, y, size, INK);
    return;
  }
  const mid = Math.ceil(s.length / 2);
  text(ctx, s.slice(0, mid), x, y - 10, size, INK);
  text(ctx, s.slice(mid), x, y + 12, size, INK);
}

function flightPoint(f: View["flyers"][number], v: View) {
  const flight = f.flight;
  if (!flight) return { x: f.x, y: f.y };
  const t = Math.max(0, Math.min(1, flight.t));
  const z = v.cam;
  const x1 = (flight.x1 - v.cage.x) * z + v.cage.x;
  const y1 = (flight.y1 - v.cage.y) * z + v.cage.y;
  const arc = Math.sin(t * Math.PI) * 86;
  return { x: flight.x0 + (x1 - flight.x0) * t, y: flight.y0 + (y1 - flight.y0) * t - arc };
}

function paintFlyer(ctx: Ctx, f: View["flyers"][number], x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(f.rot);
  drawCritter(ctx, f.vis, f.scale, f.face, f.sqx, f.sqy, f.alpha);
  ctx.restore();
}

let stallImg: HTMLImageElement | null = null;

export function loadStall() {
  if (stallImg || typeof Image === "undefined") return;
  const img = new Image();
  const base = (window as unknown as { __ASSET_BASE__?: string }).__ASSET_BASE__ ?? "/";
  img.onload = () => {
    stallImg = img;
  };
  img.src = `${base}stall-bg.jpg`;
}

function paintBackdrop(ctx: Ctx, v: View) {
  if (!stallImg) return false;
  const iw = stallImg.naturalWidth;
  const ih = stallImg.naturalHeight;
  const scale = Math.max(v.vw / iw, v.vh / ih);
  const w = iw * scale;
  const h = ih * scale;
  ctx.drawImage(stallImg, (v.vw - w) / 2, (v.vh - h) / 2, w, h);
  return true;
}

export function render(ctx: Ctx, v: View) {
  const shake = v.reduced ? 0 : v.shake * v.shake;
  const sx = Math.sin(v.time * 53) * 7 * shake;
  const sy = Math.cos(v.time * 47) * 5 * shake;
  ctx.save();
  ctx.translate(sx, sy);
  const painted = paintBackdrop(ctx, v);

  const z = v.cam;
  ctx.save();
  ctx.translate(v.cage.x, v.cage.y);
  ctx.scale(z, z);
  ctx.translate(-v.cage.x, -v.cage.y);
  if (!painted) background(ctx, v);

  if (v.phase !== "card") drawGuest(ctx, v, "body");
  drawCage(ctx, v);
  drawGuest(ctx, v, v.phase === "card" ? "all" : "head");

  for (const f of v.flyers) {
    if (f.flight) continue;
    paintFlyer(ctx, f, f.x, f.y);
  }
  drawParticles(ctx, v.particles);
  drawFloaters(ctx, v.floaters);
  if (v.finger && v.finger.space === "world" && !v.reduced) drawHand(ctx, v.finger.x, v.finger.y, v.time);
  ctx.restore();

  for (const f of v.flyers) {
    if (!f.flight) continue;
    const p = flightPoint(f, v);
    paintFlyer(ctx, f, p.x, p.y);
  }

  if (v.phase === "title" || v.phase === "play" || v.phase === "slow") {
    if (!stallImg) stall(ctx, v);
    platter(ctx, v.ui.chick, v.tray.c);
    platter(ctx, v.ui.rab, v.tray.r);
    const bobC = Math.sin(v.time * 3) * 3;
    const bobR = Math.sin(v.time * 3 + 1) * 3;
    const liftC = v.drag?.kind === "c" ? 0.28 : 1;
    const liftR = v.drag?.kind === "r" ? 0.28 : 1;
    ctx.save();
    ctx.globalAlpha = liftC;
    ctx.translate(v.ui.chick.x + v.ui.chick.w / 2, v.ui.chick.y + 58 + bobC + (liftC < 1 ? 10 : 0));
    drawCritter(ctx, trayVis(v, 0), 1.15 * (0.7 + liftC * 0.3), 1, 1 + v.tray.c * 0.12, 1 - v.tray.c * 0.16);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = liftR;
    ctx.translate(v.ui.rab.x + v.ui.rab.w / 2, v.ui.rab.y + 62 + bobR + (liftR < 1 ? 10 : 0));
    drawCritter(ctx, trayVis(v, 1), 1.12 * (0.7 + liftR * 0.3), 1, 1 + v.tray.r * 0.12, 1 - v.tray.r * 0.16);
    ctx.restore();
    chip(ctx, v.ui.chick, "1头2脚");
    chip(ctx, v.ui.rab, "1头4脚");
  }

  if (v.drag && !v.drag.inside) {
    const d = v.drag.depth;
    ctx.save();
    ctx.translate(v.drag.x, v.drag.y - 36);
    drawCritter(
      ctx,
      trayVis(v, v.drag.kind === "r" ? 1 : 0),
      1.05,
      v.drag.x < v.vw / 2 ? 1 : -1,
      1 + d * 0.12,
      Math.max(0.84, 1 - d * 0.1),
      1,
    );
    ctx.restore();
  }
  if (v.drag?.inside) {
    text(ctx, "松手", v.vw / 2, v.cage.y - v.cage.h * 0.55, 18, CREAM, INK);
  }

  if (v.phase === "play") {
    buttonFace(ctx, v.ui.deliver, "按住交货", v.deliverP > 0);
    ring(ctx, v.ui.deliver, v.deliverP);
  }
  if (v.phase === "title") {
    text(ctx, "按住拖进笼口", v.vw / 2, v.ui.deliver.y + 28, 22, CREAM, INK);
  }

  drawHud(ctx, v);
  if (v.finger && v.finger.space === "ui" && !v.reduced) drawHand(ctx, v.finger.x, v.finger.y, v.time);
  if (v.phase === "card") drawCard(ctx, v);
  ctx.restore();
}

function stall(ctx: Ctx, v: View) {
  const y = v.ui.chick.y - 14;
  const g = ctx.createLinearGradient(0, y, 0, v.vh);
  g.addColorStop(0, "#e7b56a");
  g.addColorStop(0.08, "#c4843c");
  g.addColorStop(1, "#8a4e22");
  ctx.fillStyle = g;
  ctx.fillRect(-80, y, v.vw + 160, v.vh - y + 80);
  ctx.fillStyle = "#6a3d18";
  ctx.fillRect(-80, y, v.vw + 160, 12);
  ctx.fillStyle = "rgba(255,236,196,0.35)";
  ctx.fillRect(-80, y + 12, v.vw + 160, 4);
}

function chip(ctx: Ctx, r: Rect, label: string) {
  const x = r.x + r.w / 2;
  const y = r.y + r.h - 16;
  ctx.fillStyle = CREAM;
  rr(ctx, x - 36, y - 11, 72, 22, 11);
  fillStroke(ctx, 2);
  text(ctx, label, x, y, 13, BERRY);
}

function trayVis(v: View, look: number): CritterVis {
  const blink = (v.time + look) % 3.4 < 0.12 ? Math.sin((((v.time + look) % 3.4) / 0.12) * Math.PI) : 0;
  return {
    look,
    blink,
    pupil: Math.sin(v.time + look) * 0.3,
    mood: "happy",
    flap: Math.sin(v.time * 4 + look * 2) * 0.25,
    peck: 0,
    kick: Math.sin(v.time * 3 + look) * 0.2,
    beak: 0.15,
    earL: Math.sin(v.time * 2) * 0.2,
    earR: Math.sin(v.time * 2 + 1) * 0.2,
    breath: v.time * 2 + look,
    glow: 0,
    feetHide: false,
    headHide: false,
    feetExtend: 0,
    squeeze: 0,
  };
}

export function pokeHeadPoint(w: number, h: number, xLocal: number) {
  return { x: Math.max(-w * 0.36, Math.min(w * 0.36, xLocal)), y: -h / 2 - 6 };
}

export function pokeFeetPoint(w: number, h: number, xLocal: number) {
  return { x: Math.max(-w * 0.36, Math.min(w * 0.36, xLocal)), y: h / 2 + 10 };
}

