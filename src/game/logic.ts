import { Sfx } from "./audio";
import { cardFrame, loadStall, pokeFeetPoint, pokeHeadPoint, render } from "./draw";
import { clamp, hitRect, spring } from "./math";
import { loadCritterSprites } from "./sprites";
import type { GuestMood, Kind, Mood, Order, Particle, Phase, Poke, Rating, Rect, View } from "./types";

const TUNE = {
  chickenLoad: 9,
  rabbitLoad: 14,
  swapExtra: 8,
  swapExtraDecay: 2.4,
  dangerAt: 20,
  burstSoonAt: 10,
  decayBase: 0.55,
  decayPerChick: 0.08,
  decayPerRab: 0.22,
  pressGains: [26, 14, 7, 3],
  pressRecover: 0.9,
  holdStuffMs: 200,
  deliverMs: 720,
  swapCool: 0.46,
  hintGlow: 5.2,
  slowMo: 0.95,
  slowScale: 0.32,
};

interface Animal {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  face: number;
  rot: number;
  sqx: number;
  sqy: number;
  sqvx: number;
  sqvy: number;
  look: number;
  beak: number;
  beakV: number;
  earL: number;
  earR: number;
  earVL: number;
  earVR: number;
  mood: Mood;
  moodT: number;
  poke: Poke;
  cool: number;
  glow: number;
  seed: number;
  morph: number;
  feetExtend: number;
  radius: number;
  drawScale: number;
  blinkEvery: number;
}

interface Launch {
  kind: Kind;
  face: number;
  t: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface Escaped {
  kind: Kind;
  look: number;
  face: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  life: number;
}

interface Ui {
  chick: Rect;
  rab: Rect;
  deliver: Rect;
  start: Rect;
  next: Rect;
  mute: Rect;
  zoom: Rect;
  cage: { x: number; y: number; w: number; h: number };
}

function orderFor(i: number): Order {
  const scripted: Order[] = [
    { heads: 3, feet: 8, restless: 1, timer: 0 },
    { heads: 8, feet: 22, restless: 1, timer: 0 },
    { heads: 5, feet: 14, restless: 1, timer: 0 },
    { heads: 6, feet: 18, restless: 1.85, timer: 0 },
    { heads: 4, feet: 12, restless: 1.15, timer: 36 },
  ];
  if (i < scripted.length) return scripted[i];
  const heads = 3 + ((i * 3) % 7);
  const pairs = 1 + (i % 3);
  let feet = heads * 2 + pairs * 2;
  if (feet > heads * 4) feet = heads * 4;
  return { heads, feet, restless: i % 4 === 0 ? 1.65 : 1, timer: i % 5 === 4 ? 40 : 0 };
}

function moodOf(gag: Rating["gag"]): GuestMood {
  if (gag === "lift") return "lift";
  if (gag === "side") return "side";
  if (gag === "calc") return "calc";
  if (gag === "fall") return "fall";
  return "calm";
}

export class CageGame {
  private ctx: CanvasRenderingContext2D;
  private sfx = new Sfx();
  private alive = false;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private time = 0;
  private cssW = 1;
  private cssH = 1;
  private dpr = 1;
  private u = 1;
  private reduced = false;
  private ro: ResizeObserver | null = null;
  private pointer: number | null = null;

  private phase: Phase = "title";
  private orderIndex = 0;
  private order: Order = orderFor(0);
  private cleared = 0;
  private animals: Animal[] = [];
  private launches: Launch[] = [];
  private escaped: Escaped[] = [];
  private particles: Particle[] = [];
  private floaters: View["floaters"] = [];
  private nextId = 1;

  private timeAcc = 0;
  private pressBonus = 0;
  private pressLevel = 0;
  private lastPress = -99;
  private swapExtra = 0;
  private justBurst = 0;
  private immune = 0;
  private freeze = 0;
  private pressVis = 0;
  private cageSx = 1;
  private cageSy = 1;
  private cageSxVel = 0;
  private cageSyVel = 0;
  private cageRot = 0;
  private cageRotVel = 0;
  private shake = 0;
  private cam = 1;
  private camV = 0;
  private camTarget = 1;
  private pts = new Map<number, { x: number; y: number }>();

  private guestY = 200;
  private guestYV = 0;
  private guestRot = 0;
  private guestRotV = 0;
  private moodLock = 0;
  private lockedMood: GuestMood = "calm";

  private holding: "deliver" | null = null;
  private holdAcc = 0;
  private deliverP = 0;
  private trayC = 0;
  private trayR = 0;
  private gesture: "drag" | "twist" | "lid" | null = null;
  private dragKind: Kind = "c";
  private dragX = 0;
  private dragY = 0;
  private dragDepth = 0;
  private dragNudge = 0;
  private dragIn = false;
  private dragEntered = false;
  private twistId = -1;
  private twistLast = 0;
  private twistAcc = 0;
  private lidPull = 0;
  private lidY0 = 0;
  private camPunch = 0;
  private camPunchTo = 1;

  private didStuff = false;
  private didSwap = false;
  private idleFor = 0;
  private feetHintT = 0;
  private feetHinted = false;
  private pokeCd = 0;
  private warned = false;
  private celebrated = false;
  private orderT = 0;
  private timeLeft = 0;
  private timerBlew = false;
  private card: Rating | null = null;
  private cardAge = 0;
  private pending: Rating | null = null;
  private slowT = 0;
  private lay: Ui = blankUi();
  private status = "";

  constructor(
    private canvas: HTMLCanvasElement,
    private onStatus: (s: string) => void,
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("无法打开画布");
    this.ctx = ctx;
    this.loadSave();
  }

  start() {
    this.alive = true;
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.resize();
    this.beginTitle();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
    window.addEventListener("resize", this.resize);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.canvas);
    this.canvas.addEventListener("pointerdown", this.onDown);
    this.canvas.addEventListener("pointermove", this.onMove);
    this.canvas.addEventListener("pointerup", this.onUp);
    this.canvas.addEventListener("pointercancel", this.onUp);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    window.addEventListener("pointermove", this.onMove);
    window.addEventListener("pointerup", this.onUp);
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("keyup", this.onKeyUp);
    this.canvas.addEventListener("contextmenu", this.block);
    void document.fonts?.load("32px 'ZCOOL KuaiLe'");
    loadCritterSprites();
    loadStall();
    this.expose();
  }

  stop() {
    this.alive = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    this.ro?.disconnect();
    this.canvas.removeEventListener("pointerdown", this.onDown);
    this.canvas.removeEventListener("pointermove", this.onMove);
    this.canvas.removeEventListener("pointerup", this.onUp);
    this.canvas.removeEventListener("pointercancel", this.onUp);
    this.canvas.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerup", this.onUp);
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("keyup", this.onKeyUp);
    this.canvas.removeEventListener("contextmenu", this.block);
    const w = window as unknown as { __cage?: unknown };
    if (w.__cage) delete w.__cage;
  }

  private frame = (t: number) => {
    if (!this.alive) return;
    const dt = Math.min(0.05, (t - this.last) / 1000 || 0);
    this.last = t;
    this.acc += dt;
    this.directCam(dt);
    [this.cam, this.camV] = spring(this.cam, this.camV, this.camTarget, dt, 42, 12);
    let guard = 0;
    while (this.acc >= 1 / 60 && guard++ < 4) {
      this.sim(1 / 60);
      this.acc -= 1 / 60;
    }
    this.drawFrame();
    this.pushStatus();
    this.raf = requestAnimationFrame(this.frame);
  };

  private resize = () => {
    const r = this.canvas.getBoundingClientRect();
    this.cssW = Math.max(1, r.width);
    this.cssH = Math.max(1, r.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
    const u = Math.min(this.cssW / 430, this.cssH / 760);
    this.u = Math.max(0.01, u);
    this.lay = this.computeUi();
  };

  private metrics() {
    const vw = this.cssW / this.u;
    const vh = this.cssH / this.u;
    return { vw, vh };
  }

  private computeUi(): Ui {
    const { vw, vh } = this.metrics();
    const col = Math.min(430, vw - 16);
    const left = (vw - col) / 2;
    const trayH = 124;
    const delH = 56;
    const deliver = { x: left + 16, y: vh - 16 - delH, w: col - 32, h: delH };
    const trayY = deliver.y - 12 - trayH;
    const gap = 12;
    const btnW = (col - 32 - gap) / 2;
    const chick = { x: left + 16, y: trayY, w: btnW, h: trayH };
    const rab = { x: chick.x + btnW + gap, y: trayY, w: btnW, h: trayH };
    const start = { x: deliver.x, y: deliver.y, w: deliver.w, h: deliver.h };
    const mute = { x: 12, y: 10, w: 44, h: 36 };
    const zoom = { x: 12, y: 52, w: 72, h: 36 };
    const cageBottom = trayY - 18;
    const cageTopMin = 176;
    const cageH = clamp(cageBottom - cageTopMin, 200, 460);
    const cageTop = cageBottom - cageH;
    const cage = { x: vw / 2, y: cageTop + cageH / 2, w: Math.min(col - 28, 392), h: cageH };
    const next = cardFrame(vw, vh).next;
    return { chick, rab, deliver, start, next, mute, zoom, cage };
  }

  private beginTitle() {
    this.phase = "title";
    this.orderIndex = 0;
    this.order = orderFor(0);
    this.resetWorld();
    this.timeLeft = 0;
    this.pushStatus();
  }

  private startOrder(i: number) {
    this.phase = "play";
    this.orderIndex = i;
    this.order = orderFor(i);
    this.resetWorld();
    this.orderT = performance.now();
    this.timeLeft = this.order.timer;
    this.timerBlew = false;
    this.feetHinted = i > 0;
    this.didStuff = false;
    this.didSwap = false;
    this.pushStatus();
  }

  private resetWorld() {
    this.animals = [];
    this.launches = [];
    this.escaped = [];
    this.particles = [];
    this.floaters = [];
    this.timeAcc = 0;
    this.pressBonus = 0;
    this.pressLevel = 0;
    this.lastPress = -99;
    this.swapExtra = 0;
    this.justBurst = 0;
    this.immune = 0;
    this.freeze = 0;
    this.pressVis = 0;
    this.cageSx = 1;
    this.cageSy = 1;
    this.cageSxVel = 0;
    this.cageSyVel = 0;
    this.cageRot = 0;
    this.cageRotVel = 0;
    this.shake = 0;
    this.holding = null;
    this.holdAcc = 0;
    this.deliverP = 0;
    this.trayC = 0;
    this.trayR = 0;
    this.idleFor = 0;
    this.feetHintT = 0;
    this.pokeCd = 0.5;
    this.warned = false;
    this.celebrated = false;
    this.card = null;
    this.pending = null;
    this.moodLock = 0;
    this.guestRot = 0;
    this.guestRotV = 0;
  }

  private sim(real: number) {
    this.time += real;
    if (this.freeze > 0) this.freeze = Math.max(0, this.freeze - real);
    const frozen = this.freeze > 0;
    const slow = this.phase === "slow";
    const scale = slow ? (this.reduced ? 0.65 : TUNE.slowScale) : 1;
    const juice = real * scale;
    const motion = frozen ? 0 : juice;
    const play = this.phase === "play" && !frozen ? juice : 0;
    if (slow) {
      this.slowT -= real;
      if (this.slowT <= 0) this.endSlow();
    }
    if (this.phase === "card") this.cardAge += real;
    if (this.holding === "deliver" && this.phase === "play") {
      this.deliverP += real / (TUNE.deliverMs / 1000);
      if (this.deliverP >= 1) this.finishDeliver();
    } else if (this.holding !== "deliver") {
      this.deliverP = Math.max(0, this.deliverP - real * 3);
    }
    this.trayC = Math.max(0, this.trayC - juice * 3);
    this.trayR = Math.max(0, this.trayR - juice * 3);
    this.step(motion, juice, play);
  }

  private step(motion: number, juice: number, play: number) {
    const cage = this.lay.cage;
    const n = this.animals.length;
    let chicks = 0;
    let rabs = 0;
    for (const a of this.animals) {
      if (a.kind === "r") rabs += 1;
      else chicks += 1;
    }
    if (play > 0 && n > 0) {
      const restless =
        this.order.restless *
        (TUNE.decayBase + chicks * TUNE.decayPerChick + rabs * TUNE.decayPerRab);
      this.timeAcc += restless * play;
      this.swapExtra = Math.max(0, this.swapExtra - TUNE.swapExtraDecay * play);
      this.pressBonus = Math.max(0, this.pressBonus - (8 + this.pressBonus * 0.55) * play);
      this.justBurst = Math.max(0, this.justBurst - play);
      this.immune = Math.max(0, this.immune - play);
      this.idleFor += play;
      this.feetHintT = Math.max(0, this.feetHintT - play);
      if (this.order.timer > 0) {
        this.timeLeft -= play;
        if (this.timeLeft <= 0 && !this.timerBlew) {
          this.timerBlew = true;
          this.timeAcc += 30;
          this.float("等不及了", cage.x, cage.y - cage.h * 0.35, "#ffe1e6");
          this.sfx.creak();
          this.kickCage(0.7);
        }
      }
    }
    this.pressVis = Math.max(0, this.pressVis - juice * 1.7);
    if (this.moodLock > 0) this.moodLock = Math.max(0, this.moodLock - juice);

    const stab = this.stability();
    const breath = Math.sin(this.time * 2.5) * 0.01;
    const lid = this.gesture === "lid" ? this.lidPull * this.lidGive() : 0;
    [this.cageSx, this.cageSxVel] = spring(this.cageSx, this.cageSxVel, 1 + breath + lid * 0.04, juice, 70, 12);
    [this.cageSy, this.cageSyVel] = spring(this.cageSy, this.cageSyVel, 1 + breath * 0.5 - lid * 0.07, juice, 70, 12);
    [this.cageRot, this.cageRotVel] = spring(this.cageRot, this.cageRotVel, 0, juice, 46, 10);
    this.shake = Math.max(0, this.shake - juice * 1.5);
    if (this.gesture !== "twist") this.twistAcc *= Math.max(0, 1 - juice * 9);

    const guestTarget = cage.y - cage.h / 2 + 38 + (this.guestMood() === "fall" ? 56 : this.guestMood() === "lift" ? -30 : 0);
    const guestRotT = this.guestMood() === "fall" ? 1.05 : this.guestMood() === "worry" ? -0.08 : 0;
    [this.guestY, this.guestYV] = spring(this.guestY, this.guestYV, guestTarget, juice, 36, 9);
    [this.guestRot, this.guestRotV] = spring(this.guestRot, this.guestRotV, guestRotT, juice, 30, 8);

    this.layoutAnimals();
    for (const a of this.animals) this.stepAnimal(a, motion, juice, stab);

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.animals.length; i++) {
        for (let j = i + 1; j < this.animals.length; j++) {
          const a = this.animals[i];
          const b = this.animals[j];
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const min = (a.radius + b.radius) * 0.9;
          if (d < min) {
            const push = (min - d) * 0.45;
            dx /= d;
            dy /= d;
            a.x -= dx * push;
            a.y -= dy * push;
            b.x += dx * push;
            b.y += dy * push;
          }
        }
      }
    }
    const rx = cage.w * 0.34;
    const ry = cage.h * 0.28;
    for (const a of this.animals) {
      const nx = a.x / rx;
      const ny = a.y / ry;
      const d = Math.hypot(nx, ny);
      if (d > 1) {
        a.x = (nx / d) * rx;
        a.y = (ny / d) * ry;
        a.vx *= 0.5;
        a.vy *= 0.5;
      }
    }

    for (const L of this.launches) L.t += motion / 0.36;
    const landed = this.launches.filter((L) => L.t >= 1);
    this.launches = this.launches.filter((L) => L.t < 1);
    for (const L of landed) this.land(L);

    for (const e of this.escaped) {
      e.life -= juice;
      e.x += e.vx * juice;
      e.y += e.vy * juice;
      e.vy += 620 * juice;
      e.rot += e.vr * juice;
    }
    const { vh } = this.metrics();
    this.escaped = this.escaped.filter((e) => e.life > 0 && e.y < vh + 100);

    for (const p of this.particles) {
      p.life -= juice;
      p.x += p.vx * juice;
      p.y += p.vy * juice;
      p.vy += 380 * juice;
      p.rot += p.vr * juice;
    }
    this.particles = this.particles.filter((p) => p.life > 0).slice(-160);
    for (const f of this.floaters) {
      f.life -= juice;
      f.y -= 32 * juice;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);

    if (this.phase === "play" && n > 0) {
      if (stab < TUNE.dangerAt && !this.warned) {
        this.warned = true;
        this.sfx.creak();
      }
      if (stab > 34) this.warned = false;
      this.maybePoke(play, stab);
      const counts = this.counts();
      const matched = counts.heads === this.order.heads && counts.feet === this.order.feet;
      if (matched && !this.celebrated) {
        this.celebrated = true;
        this.sfx.sparkle();
        this.float("齐了", cage.x, cage.y - 30, "#fff6c8");
      }
      if (!matched) this.celebrated = false;
      if (stab <= 0 && this.immune <= 0) this.burst();
    }
  }

  private stepAnimal(a: Animal, motion: number, juice: number, stab: number) {
    [a.x, a.vx] = spring(a.x, a.vx, a.tx, motion, 14, 7.5);
    [a.y, a.vy] = spring(a.y, a.vy, a.ty, motion, 14, 7.5);
    a.vx += Math.sin(this.time * 2.4 + a.seed) * 10 * motion;
    const twisting = a.id === this.twistId && Math.abs(this.twistAcc) > 0.02;
    a.rot = twisting
      ? this.twistAcc
      : Math.sin(this.time * (a.poke ? 16 : 2.2) + a.seed) * (a.poke ? 0.12 : 0.04);

    let tsx = 1;
    let tsy = 1;
    if (a.morph > 0) {
      const p = a.morph;
      if (p < 0.34) {
        tsx = 1.32;
        tsy = 0.68;
      } else if (p < 0.68) {
        tsx = 0.8;
        tsy = 1.34;
      } else {
        tsx = 1.06;
        tsy = 0.94;
      }
    }
    if (this.pressVis > 0 || (this.gesture === "lid" && this.lidPull > 0)) {
      const s = Math.max(this.pressVis, this.gesture === "lid" ? this.lidPull * this.lidGive() : 0);
      tsy *= 1 - 0.22 * s;
      tsx *= 1 + 0.14 * s;
    }
    if (twisting) {
      const s = 1 + Math.min(0.34, Math.abs(this.twistAcc) * 0.28);
      tsx *= s;
      tsy /= s;
    }
    [a.sqx, a.sqvx] = spring(a.sqx, a.sqvx, tsx, juice, 48, 9);
    [a.sqy, a.sqvy] = spring(a.sqy, a.sqvy, tsy, juice, 48, 9);

    const lookT = a.kind === "r" ? 1 : 0;
    a.look += (lookT - a.look) * Math.min(1, juice * (a.morph > 0 ? 9 : 6));
    if (a.morph > 0) {
      a.morph += juice / 0.48;
      if (a.morph >= 1) a.morph = 0;
    }
    a.cool = Math.max(0, a.cool - juice);
    a.moodT = Math.max(0, a.moodT - juice);
    if (a.moodT <= 0) a.mood = stab < 14 && this.phase === "play" ? "worry" : "ok";

    const earL = Math.sin(this.time * 2.1 + a.seed) * 0.22 + (a.poke ? Math.sin(this.time * 15) * 0.3 : 0);
    const earR = Math.sin(this.time * 2.4 + a.seed + 1) * 0.22 - (a.poke ? Math.sin(this.time * 15) * 0.3 : 0);
    [a.earL, a.earVL] = spring(a.earL, a.earVL, earL, juice, 34, 7);
    [a.earR, a.earVR] = spring(a.earR, a.earVR, earR, juice, 34, 7);
    const beakT = a.morph > 0 || a.mood === "wow" ? 1 : a.poke === "head" ? 0.55 : 0.08;
    [a.beak, a.beakV] = spring(a.beak, a.beakV, beakT, juice, 40, 8);
    const feetT = a.poke === "both" ? 1 : 0;
    a.feetExtend += (feetT - a.feetExtend) * Math.min(1, juice * 8);

    const crowd = this.crowd();
    a.drawScale = crowd * (a.kind === "r" ? 0.8 : 0.72);
    a.radius = 27 * a.drawScale;
    a.glow = 0;
  }

  private layoutAnimals() {
    const cage = this.lay.cage;
    const list = this.animals;
    const n = list.length;
    if (!n) return;
    const cols = n <= 2 ? n : n <= 6 ? Math.ceil(n / 2) : Math.ceil(Math.sqrt(n));
    const rows = Math.ceil(n / cols);
    const spacingX = Math.min(62, (cage.w * 0.62) / Math.max(1, cols));
    const spacingY = Math.min(54, (cage.h * 0.42) / Math.max(1, rows));
    const ordered = [...list].sort((a, b) => a.id - b.id);
    ordered.forEach((a, i) => {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const countThis = row === rows - 1 ? n - row * cols : cols;
      a.tx = (col - (countThis - 1) / 2) * spacingX;
      a.ty = (row - (rows - 1) / 2) * spacingY + cage.h * 0.04;
    });
  }

  private maybePoke(play: number, stab: number) {
    if (play <= 0) return;
    if (stab >= TUNE.dangerAt) return;
    this.pokeCd -= play;
    if (this.pokeCd > 0) return;
    const poking = this.animals.filter((a) => a.poke).length;
    const want = stab < TUNE.burstSoonAt ? 3 : 2;
    if (poking >= want) return;
    const pool = this.animals.filter((a) => !a.poke && a.morph <= 0);
    if (!pool.length) return;
    pool.sort((a, b) => Math.abs(b.x) + Math.abs(b.y) - (Math.abs(a.x) + Math.abs(a.y)));
    const a = pool[0];
    a.poke = a.kind === "c" ? "head" : "both";
    a.mood = "wow";
    a.moodT = 0.4;
    this.pokeCd = 0.75;
    if (a.poke === "both" && !this.feetHinted) {
      this.feetHinted = true;
      this.feetHintT = 2.6;
    }
  }

  private burst() {
    if (this.phase !== "play") return;
    const list = [...this.animals].sort((a, b) => Math.abs(b.x) + Math.abs(b.y) - (Math.abs(a.x) + Math.abs(a.y)));
    let nEsc = 1 + Math.floor(list.length / 4);
    if (list.length <= 1) nEsc = 0;
    if (nEsc >= list.length) nEsc = list.length - 1;
    const fly = new Set(list.slice(0, nEsc));
    for (const a of fly) {
      const p = this.localToScreen(a.x, a.y);
      const dir = Math.sign(a.x) || (Math.random() < 0.5 ? -1 : 1);
      this.escaped.push({
        kind: a.kind,
        look: a.look,
        face: a.face,
        x: p.x,
        y: p.y,
        vx: dir * (200 + Math.random() * 140),
        vy: -280 - Math.random() * 90,
        rot: 0,
        vr: dir * 7,
        life: 1.7,
      });
    }
    this.animals = this.animals.filter((a) => !fly.has(a));
    for (const a of this.animals) {
      a.poke = null;
      a.mood = "dizzy";
      a.moodT = 1.3;
    }
    this.timeAcc = Math.max(0, this.timeAcc - 26);
    this.pressBonus = 0;
    this.swapExtra *= 0.3;
    this.phase = "slow";
    this.slowT = this.reduced ? 0.4 : TUNE.slowMo;
    this.immune = 1;
    this.holding = null;
    this.kickCage(1.5);
    this.shake = Math.min(1, this.shake + 0.9);
    this.punchCam(0.7, 0.85);
    this.gesture = null;
    this.sfx.burst();
    const c = this.lay.cage;
    this.float("砰", c.x, c.y - 20, "#fff6e4");
    this.bits(c.x, c.y, 14, "kernel", "#ffd36a", 260);
    this.bits(c.x, c.y, 10, "star", "#fff3a0", 220);
    this.bits(c.x, c.y, 6, "bar", "#c9843c", 200);
    this.bits(c.x, c.y, 8, "feather", "#fff3b0", 180);
    this.layoutAnimals();
  }

  private endSlow() {
    if (this.pending) {
      const rating = this.pending;
      this.pending = null;
      this.openCard(rating);
    } else {
      this.phase = "play";
      this.justBurst = 1.45;
    }
  }

  private stuff(kind: Kind) {
    if (this.phase !== "play") return;
    this.didStuff = true;
    this.idleFor = 0;
    const btn = kind === "c" ? this.lay.chick : this.lay.rab;
    if (kind === "c") this.trayC = 1;
    else this.trayR = 1;
    const spot = this.localToScreen((Math.random() - 0.5) * this.lay.cage.w * 0.25, (Math.random() - 0.5) * 20);
    this.launches.push({
      kind,
      face: Math.random() < 0.5 ? -1 : 1,
      t: 0,
      x0: btn.x + btn.w / 2,
      y0: btn.y + 48,
      x1: spot.x,
      y1: spot.y,
    });
    this.kickCage(0.35);
    this.punchCam(1.12, 0.22);
  }

  private land(L: Launch) {
    const local = this.screenToLocal(L.x1, L.y1);
    const a = this.make(L.kind);
    a.x = local.x;
    a.y = local.y - 10;
    a.face = L.face;
    a.look = L.kind === "r" ? 1 : 0;
    a.sqx = 1.3;
    a.sqy = 0.66;
    a.mood = "wow";
    a.moodT = 0.35;
    a.beak = 1;
    this.animals.push(a);
    this.layoutAnimals();
    const p = this.localToScreen(a.x, a.y);
    this.kickCage(0.85);
    this.freeze = this.reduced ? 0 : 0.04;
    this.shake = Math.min(1, this.shake + 0.28);
    this.sfx.stuff(L.kind);
    this.float("咚", p.x, p.y - 28, L.kind === "r" ? "#fff" : "#ffe56a");
    this.bits(p.x, p.y, 5, "dust", "rgba(255,236,196,0.95)", 90);
    if (L.kind === "c") this.bits(p.x, p.y - 10, 4, "feather", "#fff1a8", 140);
    this.punchCam(1.16, 0.24);
  }

  private dropAtFinger() {
    if (this.phase === "title") this.startOrder(0);
    if (this.phase !== "play") return;
    const kind = this.dragKind;
    this.didStuff = true;
    this.idleFor = 0;
    if (kind === "c") this.trayC = 1;
    else this.trayR = 1;
    const w = this.toWorld(this.dragX, this.dragY);
    const local = this.screenToLocal(w.x, w.y);
    const cage = this.lay.cage;
    const a = this.make(kind);
    a.x = clamp(local.x, -cage.w * 0.28, cage.w * 0.28);
    a.y = clamp(local.y, -cage.h * 0.2, cage.h * 0.22);
    a.face = this.dragX < cage.x ? 1 : -1;
    a.look = kind === "r" ? 1 : 0;
    a.sqx = 1.48;
    a.sqy = 0.6;
    a.mood = "wow";
    a.moodT = 0.45;
    a.beak = 1;
    this.animals.push(a);
    this.layoutAnimals();
    const p = this.localToScreen(a.x, a.y);
    this.kickCage(1.05);
    this.freeze = this.reduced ? 0 : 0.05;
    this.shake = Math.min(1, this.shake + 0.36);
    this.sfx.stuff(kind);
    this.float("咚", p.x, p.y - 28, kind === "r" ? "#fff" : "#ffe56a");
    this.bits(p.x, p.y, 8, "dust", "rgba(255,236,196,0.95)", 120);
    if (kind === "c") this.bits(p.x, p.y - 10, 5, "feather", "#fff1a8", 160);
    this.punchCam(1.18, 0.28);
  }

  private trySwap(a: Animal) {
    if (this.phase !== "play") return;
    if (a.cool > 0 || a.morph > 0) {
      a.sqvx += 3;
      this.sfx.deny();
      return;
    }
    a.kind = a.kind === "c" ? "r" : "c";
    a.morph = 0.001;
    a.cool = TUNE.swapCool;
    a.poke = null;
    a.mood = "wow";
    a.moodT = 0.5;
    if (a.kind === "r") {
      this.swapExtra += TUNE.swapExtra;
      a.earVL = -8;
      a.earVR = 8;
    }
    this.didSwap = true;
    this.idleFor = 0;
    const p = this.localToScreen(a.x, a.y);
    this.kickCage(1);
    this.freeze = this.reduced ? 0 : 0.045;
    this.sfx.morph();
    this.float("咯噔", p.x, p.y - 36, "#fff6e4");
    this.bits(p.x, p.y, 9, "feather", "#fff3b0", 170);
    this.bits(p.x, p.y, 4, "spark", "#ffe56a", 120);
    this.layoutAnimals();
  }

  private tuck(a: Animal) {
    if (!a.poke) return;
    a.poke = null;
    a.sqx = 1.18;
    a.sqy = 0.78;
    a.mood = "happy";
    a.moodT = 0.35;
    this.sfx.tuck();
    this.idleFor = 0;
    this.feetHintT = 0;
    const p = this.localToScreen(a.x, a.y);
    this.float("进去", p.x, p.y - 30, "#fff");
    this.kickCage(0.4);
  }

  private pressCage() {
    if (this.phase !== "play") return;
    if (this.time - this.lastPress > TUNE.pressRecover) this.pressLevel = 0;
    const gain = TUNE.pressGains[Math.min(this.pressLevel, TUNE.pressGains.length - 1)];
    this.pressBonus += gain;
    const power = [1, 0.7, 0.46, 0.28][Math.min(this.pressLevel, 3)];
    this.pressLevel += 1;
    this.lastPress = this.time;
    this.pressVis = power;
    this.idleFor = 0;
    this.kickCage(power);
    this.freeze = this.reduced ? 0 : 0.03;
    this.sfx.boop(power);
    this.float(power > 0.5 ? "啵" : "噗", this.lay.cage.x, this.lay.cage.y - 16, "#fff");
    this.bits(this.lay.cage.x, this.lay.cage.y + 10, 6, "dust", "rgba(255,236,196,0.9)", 70);
    for (const a of this.animals) {
      a.mood = "wow";
      a.moodT = 0.18;
    }
  }

  private kickCage(power: number) {
    const amp = this.reduced ? 0.35 : 1;
    this.cageSyVel -= 3.3 * power * amp;
    this.cageSxVel += 1.7 * power * amp;
    this.cageRotVel += (Math.random() - 0.5) * 0.55 * power * amp;
    this.shake = Math.min(1, this.shake + 0.22 * power * amp);
  }

  private finishDeliver() {
    if (this.phase !== "play") return;
    this.holding = null;
    this.deliverP = 0;
    if (!this.animals.length) {
      this.sfx.deny();
      this.float("空的呀", this.lay.cage.x, this.lay.cage.y - 20, "#fff");
      this.cageRotVel = 0.45;
      return;
    }
    const rating = this.rate();
    if (rating.gag === "calc" || rating.gag === "fall") {
      this.pending = rating;
      this.phase = "slow";
      this.slowT = rating.gag === "calc" ? 1.15 : 0.8;
      this.lockedMood = moodOf(rating.gag);
      this.moodLock = 4;
      this.sfx.bad();
      this.kickCage(0.8);
      return;
    }
    this.openCard(rating);
  }

  private rate(): Rating {
    const o = this.order;
    const c = this.counts();
    const dh = Math.abs(c.heads - o.heads);
    const df = Math.abs(c.feet - o.feet);
    const stab = this.stability();
    const elapsed = (performance.now() - this.orderT) / 1000;
    if (this.justBurst > 0) {
      return { stars: 1, clutch: false, gag: "fall", title: "砰", line: "笼先炸开了，这单不算漂亮。", tip: 0 };
    }
    const clutch = stab < TUNE.dangerAt;
    if (dh === 0 && df === 0) {
      let tip = 8;
      if (elapsed < 18) tip += 4;
      else if (elapsed < 34) tip += 2;
      if (stab > 45) tip += 4;
      else if (stab > 25) tip += 2;
      if (clutch) tip += 3;
      return {
        stars: 3,
        clutch,
        gag: "lift",
        title: clutch ? "极限正好" : "正好",
        line: clutch ? "就差一口气要炸，你还交得出去。" : "头脚都对上了，这笼严丝合缝。",
        tip,
      };
    }
    if (dh <= 1 && df <= 2) {
      return {
        stars: 2,
        clutch,
        gag: "side",
        title: "行吧",
        line: "数目差不多。我记住你了。",
        tip: 2,
      };
    }
    const calc = (c.heads <= 1 && o.heads >= 5) || dh >= 3 || df >= 6;
    return {
      stars: 1,
      clutch: false,
      gag: calc ? "calc" : "fall",
      title: calc ? "……" : "哎呀",
      line: calc ? "客人沉默了三秒，掏出计算器。" : "鸡飞兔跳，客人摔倒了。",
      tip: 0,
    };
  }

  private openCard(rating: Rating) {
    this.phase = "card";
    this.card = rating;
    this.cardAge = 0;
    this.lockedMood = moodOf(rating.gag);
    this.moodLock = 8;
    this.cleared += 1;
    this.save();
    if (rating.stars === 3) {
      this.sfx.perfect();
      this.bits(this.lay.cage.x, this.lay.cage.y - 40, 12, "heart", "#ff6d8a", 160);
      this.bits(this.lay.cage.x, this.guestY, 8, "star", "#ffe56a", 140);
    } else if (rating.stars === 2) this.sfx.close();
    else this.sfx.bad();
  }

  private nextOrder() {
    if (this.phase !== "card") return;
    this.startOrder(this.orderIndex + 1);
  }

  private counts() {
    let heads = 0;
    let feet = 0;
    for (const a of this.animals) {
      heads += 1;
      feet += a.kind === "r" ? 4 : 2;
    }
    return { heads, feet };
  }

  private stability() {
    let load = this.swapExtra;
    for (const a of this.animals) load += a.kind === "r" ? TUNE.rabbitLoad : TUNE.chickenLoad;
    return 100 - load - this.timeAcc + this.pressBonus;
  }

  private crowd() {
    return clamp(1.05 - Math.max(0, this.animals.length - 1) * 0.055, 0.5, 1);
  }

  private make(kind: Kind): Animal {
    return {
      id: this.nextId++,
      kind,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      tx: 0,
      ty: 0,
      face: Math.random() < 0.5 ? -1 : 1,
      rot: 0,
      sqx: 1,
      sqy: 1,
      sqvx: 0,
      sqvy: 0,
      look: kind === "r" ? 1 : 0,
      beak: 0,
      beakV: 0,
      earL: 0,
      earR: 0,
      earVL: 0,
      earVR: 0,
      mood: "ok",
      moodT: 0,
      poke: null,
      cool: 0,
      glow: 0,
      seed: Math.random() * 10,
      morph: 0,
      feetExtend: 0,
      radius: 20,
      drawScale: 0.75,
      blinkEvery: 2.6 + Math.random() * 2.4,
    };
  }

  private guestMood(): GuestMood {
    if (this.moodLock > 0) return this.lockedMood;
    if (this.phase === "card" && this.card) return moodOf(this.card.gag);
    if (this.phase === "slow") return this.pending ? this.lockedMood : "fall";
    const stab = this.stability();
    if (this.phase === "play" && this.animals.length && stab < 10) return "shock";
    if (this.phase === "play" && this.animals.length && stab < 22) return "worry";
    return "calm";
  }

  private localToScreen(lx: number, ly: number) {
    const c = this.lay.cage;
    const x = lx * this.cageSx;
    const y = ly * this.cageSy;
    const co = Math.cos(this.cageRot);
    const si = Math.sin(this.cageRot);
    return { x: c.x + x * co - y * si, y: c.y + x * si + y * co };
  }

  private screenToLocal(sx: number, sy: number) {
    const c = this.lay.cage;
    const dx = sx - c.x;
    const dy = sy - c.y;
    const co = Math.cos(this.cageRot);
    const si = Math.sin(this.cageRot);
    const x = dx * co + dy * si;
    const y = -dx * si + dy * co;
    return { x: x / (this.cageSx || 1), y: y / (this.cageSy || 1) };
  }

  private bits(x: number, y: number, n: number, kind: Particle["kind"], color: string, speed: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({
        kind,
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30,
        life: 0.55 + Math.random() * 0.45,
        max: 0.9,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 8,
        s: 0.65 + Math.random() * 0.7,
        color,
      });
    }
  }

  private float(text: string, x: number, y: number, color: string) {
    this.floaters.push({ text, x, y, life: 0.72, max: 0.72, color });
    if (this.floaters.length > 5) this.floaters.shift();
  }

  private glowTarget() {
    if (this.phase !== "play" || this.didSwap) return null;
    if (this.idleFor < TUNE.hintGlow) return null;
    if (this.order.feet <= this.order.heads * 2) return null;
    return this.animals.find((a) => a.kind === "c" && !a.poke) ?? null;
  }

  private dragLocal() {
    const w = this.toWorld(this.dragX, this.dragY);
    const local = this.screenToLocal(w.x, w.y);
    const cage = this.lay.cage;
    return {
      lx: clamp(local.x, -cage.w * 0.3, cage.w * 0.3),
      ly: clamp(local.y, -cage.h * 0.28, cage.h * 0.24),
    };
  }

  private finger(): { x: number; y: number; space: "ui" | "world" } | null {
    if ((this.phase === "title" || (this.phase === "play" && this.orderIndex === 0)) && !this.didStuff && this.gesture !== "drag") {
      const b = this.lay.chick;
      const t = (this.time % 1.8) / 1.8;
      const u = t < 0.72 ? t / 0.72 : 1;
      const s = u * u * (3 - 2 * u);
      const x0 = b.x + b.w / 2;
      const y0 = b.y + 34;
      const x1 = this.lay.cage.x;
      const y1 = this.lay.cage.y - this.lay.cage.h * 0.05;
      return {
        x: x0 + (x1 - x0) * s,
        y: y0 + (y1 - y0) * s - Math.sin(s * Math.PI) * 40,
        space: "ui",
      };
    }
    if (this.feetHintT > 0) {
      const a = this.animals.find((an) => an.poke === "both");
      if (a) {
        const foot = pokeFeetPoint(this.lay.cage.w, this.lay.cage.h, a.x);
        const p = this.localToScreen(foot.x, foot.y);
        return { x: p.x, y: p.y - 36, space: "world" };
      }
    }
    return null;
  }

  private visOf(a: Animal): View["animals"][number]["vis"] {
    const cycle = (this.time + a.seed) % a.blinkEvery;
    const blink = cycle < 0.12 ? Math.sin((cycle / 0.12) * Math.PI) : 0;
    const pc = (this.time * 0.5 + a.seed) % 5.2;
    const peck = a.kind === "c" && !a.poke && pc > 4.75 ? (pc - 4.75) / 0.45 : 0;
    const glow = this.glowTarget()?.id === a.id ? 0.55 + 0.45 * Math.sin(this.time * 5) : 0;
    return {
      look: a.look,
      blink,
      pupil: Math.sin(this.time * 0.8 + a.seed) * 0.45,
      mood: a.mood,
      flap: Math.sin(this.time * (a.poke === "head" ? 20 : 3.4) + a.seed) * (a.poke === "head" ? 0.75 : 0.22),
      peck,
      kick: a.poke === "both" ? 0.45 + 0.55 * Math.sin(this.time * 16 + a.seed) : Math.sin(this.time * 3 + a.seed) * 0.18,
      beak: a.beak,
      earL: a.earL,
      earR: a.earR,
      breath: this.time * 2.2 + a.seed,
      glow,
      feetHide: a.poke === "both",
      headHide: a.poke === "head" || a.poke === "both",
      feetExtend: a.feetExtend,
      squeeze: this.pressVis,
    };
  }

  private view(): View {
    const { vw, vh } = this.metrics();
    const c = this.lay.cage;
    const gb = this.time % 3.6;
    const flyers: View["flyers"] = [];
    for (const L of this.launches) {
      const t = clamp(L.t, 0, 1);
      const x = L.x0 + (L.x1 - L.x0) * t;
      const y = L.y0 + (L.y1 - L.y0) * t - Math.sin(t * Math.PI) * 86;
      const stretch = Math.sin(t * Math.PI);
      flyers.push({
        x,
        y,
        rot: (L.x1 - L.x0) * -0.002 + stretch * 0.2,
        scale: 1.05,
        face: L.face,
        alpha: 1,
        sqx: 1 - stretch * 0.18,
        sqy: 1 + stretch * 0.28,
        flight: { x0: L.x0, y0: L.y0, x1: L.x1, y1: L.y1, t },
        vis: {
          look: L.kind === "r" ? 1 : 0,
          blink: 0,
          pupil: 0,
          mood: "wow",
          flap: stretch,
          peck: 0,
          kick: stretch,
          beak: 0.8,
          earL: -0.4,
          earR: 0.5,
          breath: this.time * 4,
          glow: 0,
          feetHide: false,
          headHide: false,
          feetExtend: 0,
          squeeze: 0,
        },
      });
    }
    for (const e of this.escaped) {
      flyers.push({
        x: e.x,
        y: e.y,
        rot: e.rot,
        scale: 0.9,
        face: e.face,
        alpha: clamp(e.life, 0, 1),
        sqx: 1.1,
        sqy: 0.9,
        flight: null,
        vis: {
          look: e.look,
          blink: 0,
          pupil: 0,
          mood: "dizzy",
          flap: 0.4,
          peck: 0,
          kick: 0.6,
          beak: 0.4,
          earL: 0.4,
          earR: -0.4,
          breath: this.time * 3,
          glow: 0,
          feetHide: false,
          headHide: false,
          feetExtend: 0,
          squeeze: 0,
        },
      });
    }
    const counts = this.counts();
    const stab = this.stability();
    return {
      vw,
      vh,
      time: this.time,
      reduced: this.reduced,
      shake: this.shake,
      phase: this.phase,
      cam: this.cam,
      cage: {
        x: c.x,
        y: c.y,
        w: c.w,
        h: c.h,
        sx: this.cageSx,
        sy: this.cageSy,
        rot: this.cageRot,
        bulge: this.phase === "title" ? 0.2 : clamp((74 - stab) / 74, 0, 1.25),
        squeeze: Math.max(this.pressVis, this.gesture === "lid" ? this.lidPull * this.lidGive() : 0),
        crack: this.justBurst > 0 ? 1 : stab < 10 && this.animals.length ? clamp((10 - stab) / 10, 0, 1) : 0,
        nudge: this.gesture === "drag" ? this.dragNudge : 0,
        shove: this.gesture === "drag" ? this.dragDepth : 0,
        lid: this.gesture === "lid" ? this.lidPull * this.lidGive() : 0,
      },
      animals: this.animals.map((a) => ({
        x: 0,
        y: 0,
        xLocal: a.x,
        yLocal: a.y,
        rot: a.rot,
        scale: a.drawScale,
        face: a.face,
        alpha: 1,
        sqx: a.sqx,
        sqy: a.sqy,
        flight: null,
        poke: a.poke,
        vis: this.visOf(a),
      })),
      flyers,
      particles: this.particles,
      floaters: this.floaters,
      guest: {
        x: c.x,
        y: this.guestY,
        rot: this.guestRot,
        mood: this.guestMood(),
        blink: gb < 0.12 ? Math.sin((gb / 0.12) * Math.PI) : 0,
        look: Math.sin(this.time * 0.6) * 0.5,
      },
      tray: { c: this.trayC, r: this.trayR },
      drag:
        this.gesture === "drag"
          ? {
              kind: this.dragKind,
              x: this.dragX,
              y: this.dragY,
              depth: this.dragDepth,
              inside: this.dragIn,
              ...this.dragLocal(),
            }
          : null,
      deliverP: clamp(this.deliverP, 0, 1),
      hud: {
        heads: counts.heads,
        feet: counts.feet,
        oh: this.order.heads,
        of: this.order.feet,
        cleared: this.cleared,
        timer: this.order.timer > 0 && this.phase === "play" ? Math.max(0, this.timeLeft) : -1,
        timerHot: this.timerBlew || (this.order.timer > 0 && this.timeLeft < 8),
      },
      finger: this.finger(),
      card: this.card ? { ...this.card, age: this.cardAge } : null,
      ui: {
        chick: this.lay.chick,
        rab: this.lay.rab,
        deliver: this.lay.deliver,
        start: this.lay.start,
        next: this.lay.next,
        mute: this.lay.mute,
        zoom: this.lay.zoom,
      },
      muted: this.sfx.muted,
    };
  }

  private drawFrame() {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = "#8fd4f5";
    ctx.fillRect(0, 0, this.cssW, this.cssH);
    ctx.setTransform(this.dpr * this.u, 0, 0, this.dpr * this.u, 0, 0);
    render(ctx, this.view());
  }

  private toVirt(e: { clientX: number; clientY: number }) {
    const r = this.canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / this.u, y: (e.clientY - r.top) / this.u };
  }

  private onDown = (e: PointerEvent) => {
    if (!this.alive) return;
    this.sfx.unlock();
    e.preventDefault();
    const p = this.toVirt(e);
    this.pts.set(e.pointerId, p);
    if (this.pts.size >= 2) {
      this.finishGesture(true);
      this.holding = null;
      this.pointer = null;
      return;
    }
    if (this.pointer !== null) return;
    this.pointer = e.pointerId;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (hitRect(this.lay.mute, p.x, p.y)) {
      this.sfx.muted = !this.sfx.muted;
      this.save();
      return;
    }
    if (this.phase === "card") {
      if (hitRect(this.lay.next, p.x, p.y, 8)) this.nextOrder();
      return;
    }
    if (this.phase === "title" || this.phase === "play") {
      if (hitRect(this.lay.chick, p.x, p.y)) {
        this.beginDrag("c", p.x, p.y);
        return;
      }
      if (hitRect(this.lay.rab, p.x, p.y)) {
        this.beginDrag("r", p.x, p.y);
        return;
      }
    }
    if (this.phase === "title") return;
    if (this.phase !== "play") return;
    if (hitRect(this.lay.deliver, p.x, p.y, 6)) {
      this.holding = "deliver";
      this.deliverP = 0.02;
      return;
    }
    const poked = this.pokeAt(p.x, p.y);
    if (poked) return;
    const animal = this.animalAt(p.x, p.y);
    if (animal && !animal.poke) {
      this.beginTwist(animal, p.x, p.y);
      return;
    }
    if (this.onLid(p.x, p.y)) this.beginLid(p.y);
  };

  private onMove = (e: PointerEvent) => {
    if (!this.pts.has(e.pointerId)) return;
    const p = this.toVirt(e);
    this.pts.set(e.pointerId, p);
    if (e.pointerId !== this.pointer || !this.gesture) return;
    if (this.gesture === "drag") this.moveDrag(p.x, p.y);
    else if (this.gesture === "twist") this.moveTwist(p.x, p.y);
    else if (this.gesture === "lid") this.moveLid(p.y);
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
  };

  private beginDrag(kind: Kind, x: number, y: number) {
    this.gesture = "drag";
    this.dragKind = kind;
    this.dragX = x;
    this.dragY = y;
    this.dragDepth = 0;
    this.dragIn = false;
    this.dragEntered = false;
    this.dragNudge = 0;
    if (kind === "c") this.trayC = 0.35;
    else this.trayR = 0.35;
  }

  private moveDrag(x: number, y: number) {
    this.dragX = x;
    this.dragY = y;
    const hit = this.probeMouth(x, y);
    this.dragDepth = hit.depth;
    this.dragNudge = hit.nudge;
    this.dragIn = hit.armed;
    if (hit.armed && !this.dragEntered) {
      this.dragEntered = true;
      this.sfx.creak();
    }
    if (!hit.armed) this.dragEntered = false;
  }

  private probeMouth(vx: number, vy: number) {
    const w = this.toWorld(vx, vy);
    const cage = this.lay.cage;
    const loc = this.screenToLocal(w.x, w.y);
    const nx = loc.x / (cage.w * 0.42);
    const ny = loc.y / (cage.h * 0.42);
    const inside = nx * nx + ny * ny <= 1;
    const lip = -cage.h * 0.36;
    const depth = clamp((loc.y - lip) / (cage.h * 0.55), 0, 1);
    const near = Math.abs(loc.x) < cage.w * 0.46 && loc.y > -cage.h * 0.68 && loc.y < cage.h * 0.48;
    return {
      armed: inside,
      depth: inside ? Math.max(0.42, depth) : near ? depth * 0.55 : 0,
      nudge: clamp(loc.x / (cage.w * 0.34), -1, 1),
    };
  }

  private beginTwist(a: Animal, vx: number, vy: number) {
    const s = this.localToScreen(a.x, a.y);
    const w = this.toWorld(vx, vy);
    this.gesture = "twist";
    this.twistId = a.id;
    this.twistLast = Math.atan2(w.y - s.y, w.x - s.x);
    this.twistAcc = 0;
  }

  private moveTwist(vx: number, vy: number) {
    const a = this.animals.find((an) => an.id === this.twistId);
    if (!a || this.gesture !== "twist") return;
    const s = this.localToScreen(a.x, a.y);
    const w = this.toWorld(vx, vy);
    const ang = Math.atan2(w.y - s.y, w.x - s.x);
    let d = ang - this.twistLast;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.twistLast = ang;
    this.twistAcc += d;
    if (Math.abs(this.twistAcc) > 0.9) {
      const spin = this.twistAcc;
      this.twistAcc = 0;
      this.gesture = null;
      this.trySwap(a);
      a.rot = spin > 0 ? 0.5 : -0.5;
    }
  }

  private beginLid(y: number) {
    this.gesture = "lid";
    this.lidY0 = y;
    this.lidPull = 0;
  }

  private moveLid(y: number) {
    const travel = Math.max(0, y - this.lidY0);
    this.lidPull = clamp(travel / 72, 0, 1);
  }

  private lidGive() {
    if (this.time - this.lastPress > TUNE.pressRecover) return 1;
    return [1, 0.7, 0.48, 0.3][Math.min(this.pressLevel, 3)];
  }

  private animalAt(vx: number, vy: number) {
    const w = this.toWorld(vx, vy);
    const ordered = [...this.animals].sort((a, b) => b.y - a.y);
    for (const a of ordered) {
      const s = this.localToScreen(a.x, a.y);
      if (Math.hypot(w.x - s.x, w.y - s.y) < 46 * Math.max(0.72, a.drawScale)) return a;
    }
    return null;
  }

  private onLid(vx: number, vy: number) {
    const w = this.toWorld(vx, vy);
    const c = this.lay.cage;
    const top = c.y - c.h * 0.5;
    return w.y > top - 28 && w.y < top + c.h * 0.3 && Math.abs(w.x - c.x) < c.w * 0.48;
  }

  private finishGesture(cancel: boolean) {
    if (this.gesture === "drag" && !cancel) {
      if (this.dragIn) this.dropAtFinger();
      else if (this.dragDepth > 0.12) {
        const w = this.toWorld(this.dragX, this.dragY);
        this.float("再往里", w.x, w.y - 20, "#fff6e4");
      }
    }
    if (this.gesture === "lid" && !cancel && this.phase === "play") {
      if (this.lidPull > 0.42) this.pressCage();
    }
    this.gesture = null;
    this.dragDepth = 0;
    this.dragIn = false;
    this.lidPull = 0;
  }

  private punchCam(to: number, dur: number) {
    this.camPunch = dur;
    this.camPunchTo = to;
  }

  private directCam(dt: number) {
    if (this.camPunch > 0) {
      this.camPunch = Math.max(0, this.camPunch - dt);
      this.camTarget = this.camPunchTo;
      return;
    }
    let want = 1;
    const crowded = (this.phase === "play" || this.phase === "slow") && this.animals.length > 0;
    const stab = crowded ? this.stability() : 80;
    if (crowded && stab < 16) want = 0.74;
    else if (this.gesture === "drag" && this.dragDepth > 0.08) want = 1.12;
    else if (crowded && stab < 30) want = 0.88;
    else if (this.phase === "card") want = 0.94;
    this.camTarget = want;
  }

  private pokeAt(vx: number, vy: number) {
    const wpt = this.toWorld(vx, vy);
    const cage = this.lay.cage;
    for (const a of this.animals) {
      if (!a.poke) continue;
      if (a.poke === "head" || a.poke === "both") {
        const hp = pokeHeadPoint(cage.w, cage.h, a.x);
        const s = this.localToScreen(hp.x, hp.y);
        if (Math.hypot(wpt.x - s.x, wpt.y - s.y) < 42) {
          this.tuck(a);
          return true;
        }
      }
      if (a.poke === "both") {
        const fp = pokeFeetPoint(cage.w, cage.h, a.x);
        const s = this.localToScreen(fp.x, fp.y);
        if (Math.hypot(wpt.x - s.x, wpt.y - s.y) < 46) {
          this.tuck(a);
          return true;
        }
      }
    }
    return false;
  }

  private onUp = (e: PointerEvent) => {
    this.pts.delete(e.pointerId);
    if (this.pointer !== null && e.pointerId !== this.pointer) return;
    this.finishGesture(e.type === "pointercancel");
    this.pointer = null;
    this.holding = null;
    this.holdAcc = 0;
  };

  private toWorld(x: number, y: number) {
    const z = this.cam || 1;
    const fx = this.lay.cage.x;
    const fy = this.lay.cage.y;
    return { x: (x - fx) / z + fx, y: (y - fy) / z + fy };
  }

  private onKey = (e: KeyboardEvent) => {
    if (e.repeat) return;
    if (e.key === "m" || e.key === "M") {
      this.sfx.muted = !this.sfx.muted;
      this.save();
    }
    if (this.phase === "title" && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      this.sfx.unlock();
      this.startOrder(0);
    }
    if (this.phase === "card" && (e.key === "Enter" || e.key === " ")) this.nextOrder();
    if (this.phase !== "play") return;
    this.sfx.unlock();
    if (e.key === "1" || e.key === "j" || e.key === "J") this.stuff("c");
    if (e.key === "2" || e.key === "k" || e.key === "K") this.stuff("r");
    if (e.key === " ") {
      e.preventDefault();
      this.pressCage();
    }
    if (e.key === "Enter") {
      this.holding = "deliver";
      this.deliverP = 0.02;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    if (e.key === "Enter" && this.holding === "deliver") this.holding = null;
  };

  private block = (e: Event) => e.preventDefault();

  private pushStatus() {
    const c = this.counts();
    const o = this.order;
    const text =
      this.phase === "title"
        ? "按住鸡或兔，拖进笼口，松手才塞进去。"
        : this.phase === "card"
          ? `交货：${this.card?.title ?? ""}。${this.card?.line ?? ""}`
          : `拖进笼口。按住身体转一下互变。要 ${o.heads} 头 ${o.feet} 脚，现在 ${c.heads} 头 ${c.feet} 脚。`;
    if (text !== this.status) {
      this.status = text;
      this.onStatus(text);
    }
  }

  private loadSave() {
    try {
      const raw = localStorage.getItem("cage-stuff-v1");
      if (!raw) return;
      const s = JSON.parse(raw) as { muted?: boolean; cleared?: number };
      if (typeof s.muted === "boolean") this.sfx.muted = s.muted;
      if (typeof s.cleared === "number") this.cleared = s.cleared;
    } catch {
      /* ignore */
    }
  }

  private save() {
    try {
      localStorage.setItem("cage-stuff-v1", JSON.stringify({ muted: this.sfx.muted, cleared: this.cleared }));
    } catch {
      /* ignore */
    }
  }

  private expose() {
    const api = {
      state: () => {
        const c = this.counts();
        return {
          phase: this.phase,
          heads: c.heads,
          feet: c.feet,
          oh: this.order.heads,
          of: this.order.feet,
          stability: Math.round(this.stability()),
          n: this.animals.length,
          stars: this.card?.stars ?? 0,
          orderIndex: this.orderIndex,
          clutch: this.card?.clutch ? 1 : 0,
        };
      },
      stuff: (k: string) => {
        if (this.phase === "title") this.startOrder(0);
        this.stuff(k === "r" || k === "rabbit" ? "r" : "c");
      },
      press: () => this.pressCage(),
      deliver: () => this.finishDeliver(),
      start: () => this.startOrder(0),
      next: () => this.nextOrder(),
      swap: (index = 0) => {
        const a = this.animals[index];
        if (a) this.trySwap(a);
      },
    };
    (window as unknown as { __cage: typeof api }).__cage = api;
  }
}

function blankUi(): Ui {
  const z = { x: 0, y: 0, w: 1, h: 1 };
  return { chick: z, rab: z, deliver: z, start: z, next: z, mute: z, zoom: z, cage: { x: 200, y: 300, w: 300, h: 280 } };
}
