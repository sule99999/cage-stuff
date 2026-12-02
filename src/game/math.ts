export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function spring(
  val: number,
  vel: number,
  target: number,
  dt: number,
  k = 86,
  d = 13,
): [number, number] {
  const acc = (target - val) * k - vel * d;
  vel += acc * dt;
  val += vel * dt;
  return [val, vel];
}

export function hitRect(r: { x: number; y: number; w: number; h: number }, x: number, y: number, pad = 0) {
  return x >= r.x - pad && y >= r.y - pad && x <= r.x + r.w + pad && y <= r.y + r.h + pad;
}
