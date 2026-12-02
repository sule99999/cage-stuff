import type { CritterVis, Kind } from "./types";

export type Pose = "idle" | "blink" | "wow" | "worry";

const FILES = [
  "chicken-idle",
  "chicken-blink",
  "chicken-wow",
  "chicken-worry",
  "rabbit-idle",
  "rabbit-blink",
  "rabbit-wow",
  "rabbit-worry",
] as const;

const images = new Map<string, HTMLImageElement>();
let pending = 0;
let settled = false;

function spriteSrc(name: string) {
  if (typeof window !== "undefined") {
    const data = (window as unknown as { __SPRITE_DATA__?: Record<string, string> }).__SPRITE_DATA__;
    if (data?.[name]) return data[name];
  }
  return `/sprites/${name}.png`;
}

export function loadCritterSprites() {
  if (images.size) return;
  pending = FILES.length;
  for (const name of FILES) {
    const img = new Image();
    const done = () => {
      pending -= 1;
      if (pending <= 0) settled = true;
    };
    img.onload = done;
    img.onerror = done;
    img.src = spriteSrc(name);
    images.set(name, img);
  }
}

function frame(kind: Kind, pose: Pose) {
  const img = images.get(`${kind === "c" ? "chicken" : "rabbit"}-${pose}`);
  if (img && img.complete && img.naturalWidth > 0) return img;
  const idle = images.get(kind === "c" ? "chicken-idle" : "rabbit-idle");
  if (idle && idle.complete && idle.naturalWidth > 0) return idle;
  return null;
}

export function spritesReady() {
  return frame("c", "idle") !== null && frame("r", "idle") !== null;
}

export function spritesSettled() {
  return settled;
}

export function poseFromVis(v: CritterVis): Pose {
  if (v.mood === "wow" || v.mood === "dizzy") return "wow";
  if (v.mood === "worry" || v.mood === "mad") return "worry";
  if (v.blink > 0.5) return "blink";
  return "idle";
}

export function critterFrame(kind: Kind, pose: Pose) {
  return frame(kind, pose);
}
