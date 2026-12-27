import { beeAt } from "./bee-at";

/**
 * One grain of the honeycomb gets up, goes for a wander round the ring, and comes home to the same cell. Tap it and it loops
 * the loop. Drawn on a small canvas of its own over the ring, only while it's out.
 */
const OUT = 1.34; // the same margin round the ring as the ring's own canvas
const TRIP = 15;
const LOOP = 0.85;
const TAU = Math.PI * 2;

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Where it is, `t` seconds in, as an angle and a distance from the middle in ring radiuses. Starts and ends at home. */
export const pathOf = (t: number, home: number) => {
  const x = Math.min(1, Math.max(0, t / TRIP));
  // Slow to leave, slower to land, and it hesitates on the way round.
  const round = smooth(0.03, 0.97, x) + Math.sin(x * TAU * 3) * 0.018 * smooth(0, 0.15, x) * smooth(1, 0.85, x);
  const out = smooth(0, 0.07, x) * smooth(1, 0.92, x);
  const wander = 0.14 * Math.sin(t * 1.55 + 0.6) + 0.06 * Math.sin(t * 3.7) + 0.06;
  return { angle: home + round * TAU, reach: 1 + wander * out, up: out };
};

export type Bee = { loop: () => void; stop: () => void };

/** `host` is the ring's box. `follow` is moved along with it, so there's something to tap. */
export const releaseBee = (host: HTMLElement, follow: HTMLElement, onHome: () => void): Bee => {
  const canvas = document.createElement("canvas");
  canvas.className = "bee__canvas";
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);
  const ctx = canvas.getContext("2d")!;
  const size = host.offsetWidth;
  const side = size * OUT;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.height = Math.round(side * dpr);
  const R = size * (0.5 / 1.144);
  const scale = Math.min(1.9, Math.max(1.35, size / 230));
  const paper = document.documentElement.dataset.theme === "light";
  const [body, stripe, wing, trail] = paper ? ["#b57708", "#2b1c04", "rgb(60 44 20 / 0.34)", "#8a5c08"] : ["#ffc64a", "#2a1a02", "rgb(255 246 224 / 0.62)", "#ffcf6b"];
  // Home is a cell in the first arc, which is always there.
  const home = (28 * Math.PI) / 180;

  const crumbs: { x: number; y: number; age: number }[] = [];
  let loops: number[] = [];
  let t = 0;
  let hurry = 1;
  let last = performance.now();
  let raf = 0;
  let heading = 0;
  let before: { x: number; y: number } | null = null;
  let dropped = 0;

  const draw = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt * hurry;
    loops = loops.map((at) => at + dt).filter((at) => at < LOOP);
    if (t >= TRIP) return end();

    const { angle, reach, up } = pathOf(t, home);
    let x = side / 2 + Math.sin(angle) * R * reach;
    let y = side / 2 - Math.cos(angle) * R * reach;
    // A loop is one turn of a small circle that starts and finishes where it was going anyway.
    for (const at of loops) {
      const p = smooth(0, 1, at / LOOP) * TAU;
      const r = 21 * scale;
      x += (Math.cos(angle) * Math.sin(p) + Math.sin(angle) * (1 - Math.cos(p))) * r;
      y += (Math.sin(angle) * Math.sin(p) - Math.cos(angle) * (1 - Math.cos(p))) * r;
    }
    if (before) {
      const [dx, dy] = [x - before.x, y - before.y];
      if (Math.hypot(dx, dy) > 0.05) {
        const turn = ((Math.atan2(dy, dx) - heading + Math.PI * 3) % TAU) - Math.PI;
        heading += turn * Math.min(1, dt * 16);
      }
      dropped += Math.hypot(dx, dy);
    }
    before = { x, y };
    if (dropped > 9 * scale && up > 0.4) {
      crumbs.push({ x, y, age: 0 });
      dropped = 0;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, side, side);
    ctx.fillStyle = trail;
    for (const c of crumbs) {
      c.age += dt;
      ctx.globalAlpha = Math.max(0, 0.6 * (1 - c.age / 1.5));
      ctx.beginPath();
      ctx.arc(c.x, c.y, 1.05 * scale, 0, TAU);
      ctx.fill();
    }
    while (crumbs[0]?.age > 1.5) crumbs.shift();

    // It leaves as a dot and lands as one. The wings are only there in between.
    ctx.globalAlpha = smooth(0, 0.35, t) * smooth(TRIP, TRIP - 0.35, t);
    ctx.translate(x, y);
    ctx.rotate(heading);
    ctx.scale(scale, scale);
    if (up > 0.02) {
      const beat = 0.55 + 0.45 * Math.sin(t * 74);
      ctx.fillStyle = wing;
      for (const sideOf of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(-0.6, sideOf * 4.4 * up, 2.5, 4.3 * up * beat + 0.4, sideOf * 0.35, 0, TAU);
        ctx.fill();
      }
    }
    const long = 1.7 + 3.5 * up;
    const wide = 1.7 + 1.5 * up;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, long, wide, 0, 0, TAU);
    ctx.fill();
    if (up > 0.3) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = stripe;
      ctx.globalAlpha *= smooth(0.3, 0.8, up);
      for (const at of [-2.9, -0.5]) ctx.fillRect(at, -5, 1.25, 10);
      ctx.beginPath();
      ctx.arc(long, 0, 1.9, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    beeAt.now = { x: x - (side - size) / 2, y: y - (side - size) / 2 };
    follow.style.transform = `translate(${(x - (side - size) / 2).toFixed(1)}px, ${(y - (side - size) / 2).toFixed(1)}px)`;
    raf = requestAnimationFrame(draw);
  };
  const end = () => {
    cancelAnimationFrame(raf);
    beeAt.now = null;
    canvas.remove();
    onHome();
  };
  raf = requestAnimationFrame(draw);
  return {
    loop: () => { if (loops.length < 3) loops.push(0); },
    /** Hive's over. It doesn't hang about. */
    stop: () => {
      if (hurry > 1) return;
      hurry = 5;
    },
  };
};
