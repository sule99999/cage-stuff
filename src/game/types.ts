export type Kind = "c" | "r";
export type Phase = "title" | "play" | "slow" | "card";
export type Mood = "ok" | "happy" | "wow" | "dizzy" | "mad" | "worry";
export type GuestMood = "calm" | "worry" | "shock" | "side" | "love" | "calc" | "fall" | "lift";
export type Poke = "head" | "both" | null;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Order {
  heads: number;
  feet: number;
  restless: number;
  timer: number;
}

export interface Rating {
  stars: 1 | 2 | 3;
  clutch: boolean;
  gag: "none" | "calc" | "fall" | "lift" | "side";
  title: string;
  line: string;
  tip: number;
}

export interface CritterVis {
  look: number;
  blink: number;
  pupil: number;
  mood: Mood;
  flap: number;
  peck: number;
  kick: number;
  beak: number;
  earL: number;
  earR: number;
  breath: number;
  glow: number;
  feetHide: boolean;
  headHide: boolean;
  feetExtend: number;
  squeeze: number;
}

export interface Particle {
  kind: "feather" | "dust" | "star" | "pop" | "sweat" | "kernel" | "bar" | "heart" | "spark" | "crumb";
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  rot: number;
  vr: number;
  s: number;
  color: string;
}

export interface Floater {
  text: string;
  x: number;
  y: number;
  life: number;
  max: number;
  color: string;
}

export interface Painted {
  x: number;
  y: number;
  rot: number;
  scale: number;
  face: number;
  alpha: number;
  vis: CritterVis;
  sqx: number;
  sqy: number;
  flight: { x0: number; y0: number; x1: number; y1: number; t: number } | null;
}

export interface View {
  vw: number;
  vh: number;
  time: number;
  reduced: boolean;
  shake: number;
  phase: Phase;
  cam: number;
  cage: {
    x: number;
    y: number;
    w: number;
    h: number;
    sx: number;
    sy: number;
    rot: number;
    bulge: number;
    squeeze: number;
    crack: number;
    nudge: number;
    shove: number;
    lid: number;
  };
  animals: Array<Painted & { poke: Poke; xLocal: number; yLocal: number }>;
  flyers: Painted[];
  particles: Particle[];
  floaters: Floater[];
  guest: {
    x: number;
    y: number;
    rot: number;
    mood: GuestMood;
    blink: number;
    look: number;
  };
  tray: { c: number; r: number };
  drag: { kind: Kind; x: number; y: number; depth: number; inside: boolean; lx: number; ly: number } | null;
  deliverP: number;
  hud: {
    heads: number;
    feet: number;
    oh: number;
    of: number;
    cleared: number;
    timer: number;
    timerHot: boolean;
  };
  finger: { x: number; y: number; space: "ui" | "world" } | null;
  card: (Rating & { age: number }) | null;
  ui: {
    chick: Rect;
    rab: Rect;
    deliver: Rect;
    start: Rect;
    next: Rect;
    mute: Rect;
    zoom: Rect;
  };
  muted: boolean;
}
