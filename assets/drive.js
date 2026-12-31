// How cars drive, and the tracks. The server uses the same lines, so both sides always agree. After a change, copy the
// lines between the two marks into server.js too. `node test.js` checks that they are the same.
"use strict";
// --- shared: start ---
const STEPS = 3, TICK_MS = 50; // Three steps of 1/60 second in every tick
const GRID = 6; // Bots fill the places up to this many cars
const LAPS = 3, HALF = 90, WALL = 150, SPACING = 40, CAR = 17; // Half the road, how far the cheese goes, and a car's radius
const SIZE = 1.6, TABLE = { w: 3000 * SIZE, h: 2000 * SIZE };
const RAMP = { long: 3, high: 46, half: 56 }; // Length in points
const SPARK = [30, 70]; // How long a drift has to last for a small and a big boost, in steps

// Corners of each track. The road is a smooth loop through them, and the line is at the second one.
// `hills` are [where, height, half its length], `pads` and `boxes` are places along the lap from 0 to 1, `ramps` too.
const TRACKS = [
  { name: "Margherita Mile", hills: [[.3, 110, .1], [.62, 150, .13]], ramps: [.4, .84], pads: [[.17, 30], [.57, -30], [.8, 0]], boxes: [.1, .34, .52, .73], corners: [[300, 1400], [300, 900], [340, 520], [700, 310], [1080, 560], [1450, 290], [1960, 460], [2100, 860], [2560, 980], [2700, 1420], [2200, 1720], [1450, 1660], [800, 1720], [400, 1690]] },
  { name: "Pesto Pass", hills: [[.2, 90, .08], [.5, 170, .12], [.8, 90, .08]], ramps: [.245, .64], pads: [[.1, 0], [.45, 35], [.61, 0], [.82, -35]], boxes: [.06, .3, .55, .78], corners: [[300, 1300], [300, 820], [600, 300], [1300, 270], [2050, 300], [2650, 330], [2720, 750], [2250, 880], [1750, 720], [1300, 900], [1500, 1240], [2050, 1260], [2600, 1330], [2560, 1730], [2000, 1740], [1300, 1700], [760, 1740], [380, 1660]] },
  { name: "Diavola Drop", hills: [[.18, 120, .06], [.4, 150, .09], [.68, 120, .09]], ramps: [.445, .905], pads: [[.15, 0], [.42, 0], [.62, 30], [.88, 0]], boxes: [.05, .27, .5, .82], corners: [[300, 1400], [300, 900], [290, 480], [500, 250], [760, 460], [720, 880], [780, 1260], [1040, 1240], [1130, 820], [1300, 420], [1800, 280], [2420, 250], [2720, 520], [2400, 760], [1800, 800], [1520, 1080], [1800, 1320], [2200, 1180], [2640, 1180], [2700, 1560], [2250, 1720], [1500, 1740], [800, 1720], [400, 1680]] },
].map((track) => {
  const c = track.corners.map(([x, y]) => [x * SIZE, y * SIZE]), fine = [];
  for (let i = 0; i < c.length; i++) {
    const a = c[i], b = c[(i + 1) % c.length], d = c[(i + 2) % c.length], e = c[(i + 3) % c.length];
    for (let s = 0; s < 16; s++) {
      const t = s / 16, on = (n) => .5 * (2 * b[n] + (d[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * d[n] - e[n]) * t * t + (3 * b[n] - a[n] - 3 * d[n] + e[n]) * t * t * t);
      fine.push([on(0), on(1)]);
    }
  }
  // Points at equal distances, each with the direction of the road.
  const gap = fine.map((p, i) => { const q = fine[(i + 1) % fine.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); });
  const length = gap.reduce((a, b) => a + b, 0), count = Math.round(length / SPACING), points = [];
  for (let i = 0, walked = 0; i < fine.length; i++) {
    while (points.length < count && points.length * length / count < walked + gap[i]) {
      const p = fine[i], q = fine[(i + 1) % fine.length], part = (points.length * length / count - walked) / gap[i];
      points.push({ x: p[0] + (q[0] - p[0]) * part, y: p[1] + (q[1] - p[1]) * part });
    }
    walked += gap[i];
  }
  // Round off the sharpest corners. This runs whenever a room starts, so it has to be quick.
  for (let n = 0; n < 50; n++) {
    let { x, y } = points[count - 1];
    for (let i = 0; i < count; i++) {
      const p = points[i], q = points[i + 1 < count ? i + 1 : 0], px = p.x, py = p.y;
      p.x = (x + 2 * px + q.x) / 4; p.y = (y + 2 * py + q.y) / 4;
      x = px; y = py;
    }
  }
  points.forEach((p, i) => {
    const before = points[(i + count - 1) % count], after = points[(i + 1) % count], far = Math.hypot(after.x - before.x, after.y - before.y);
    p.dx = (after.x - before.x) / far; p.dy = (after.y - before.y) / far;
    p.z = track.hills.reduce((z, [where, high, half]) => { const t = Math.abs(i / count - where) / half; return t < 1 ? z + high * (1 + Math.cos(Math.PI * t)) / 2 : z; }, 0);
  });
  const at = (where) => Math.round(where * count);
  return {
    name: track.name, points, ramps: track.ramps.map(at), pads: track.pads.map(([where, side]) => ({ k: at(where), side })),
    boxes: track.boxes.flatMap((where) => [-60, -20, 20, 60].map((side) => { const p = points[at(where)]; return { x: p.x - p.dy * side, y: p.y + p.dx * side, z: p.z }; })),
  };
});

/** The height of the floor. `f` is a place along the road in points, and `side` how far from its middle. */
function floorAt(track, f, side) {
  const { points, ramps } = track, count = points.length, i = Math.floor(f), t = f - i, a = points[(i + count) % count], b = points[(i + 1 + count) % count];
  let z = a.z + (b.z - a.z) * t;
  if (Math.abs(side) < RAMP.half) for (const k of ramps) if (f >= k && f < k + RAMP.long) z += (f - k) / RAMP.long * RAMP.high;
  return z;
}

/** Moves a car by 1/60 second. `go` and `turn` are from -1 to 1. Holding `drift` in a bend slides, and letting go of it boosts. */
function step(car, go, turn, drift, track) {
  const { points, pads } = track, count = points.length;
  if (car.safe) car.safe -= 1;
  if (car.shield) car.shield -= 1;
  if (car.spin) { car.spin -= 1; go = turn = drift = 0; }
  // The nearest point is always close to the last one, so nobody can skip part of the track.
  let near = 0, least = Infinity;
  for (let j = -3; j <= 3; j++) {
    const q = points[(car.k + j + count) % count], far = (car.x - q.x) ** 2 + (car.y - q.y) ** 2;
    if (far < least) { least = far; near = j; }
  }
  car.k = (car.k + near + count) % count;
  car.p += near;
  const at = points[car.k], side = (car.y - at.y) * at.dx - (car.x - at.x) * at.dy;

  // Up and down. A car flies when the floor drops away under it.
  const floor = floorAt(track, car.k + ((car.x - at.x) * at.dx + (car.y - at.y) * at.dy) / SPACING, side), z = car.z + (car.vz - 11) / 60;
  if (z <= floor) {
    if (car.air > 20) car.b = Math.max(car.b, 26); // A little push for landing a jump
    car.vz = Math.max(-200, Math.min(230, (floor - car.z) * 60)); car.z = floor; car.air = 0;
  } else { car.vz -= 11; car.z = z; if (z > floor + 2) car.air += 1; }
  const flying = car.air > 3, off = Math.abs(side) > HALF && !flying;
  if (!flying) for (const pad of pads) if (Math.abs(car.k - pad.k) < 2 && Math.abs(side - pad.side) < 40) car.b = 55;

  const speed = car.vx * Math.cos(car.a) + car.vy * Math.sin(car.a);
  if (!car.d && drift && turn && speed > 220 && !flying && !off) { car.d = Math.sign(turn); car.c = 0; }
  if (car.d) {
    if (drift && speed > 150 && !off) { if (!flying) car.c += turn * car.d > 0 ? 1.4 : 1; turn = car.d * (.72 + .5 * turn * car.d); }
    else { if (!drift && !off && car.c > SPARK[0]) car.b = Math.max(car.b, car.c > SPARK[1] ? 62 : 30); car.d = car.c = 0; }
  }
  // With the pedal down, a car that is stuck against the edge can still turn away.
  const grip = go > 0 && speed > -40 ? Math.max(speed, 60) : speed;
  car.s += (turn - car.s) * .16;
  car.a += car.s * 2.4 / 60 * Math.max(-1, Math.min(1, grip / 150)) * (flying ? .4 : 1);
  const fx = Math.cos(car.a), fy = Math.sin(car.a);
  let ahead = car.vx * fx + car.vy * fy, slide = car.vy * fx - car.vx * fy;
  const push = go > 0 ? go * 380 : ahead > 0 ? go * 640 : go * 190;
  if (!flying) {
    ahead += (push + (car.b ? 290 : 0) - ahead * (car.spin ? 2.4 : off && !car.b ? 1.8 : .77)) / 60;
    slide *= 1 - (car.d ? 3.2 : off ? 3.5 : 7) / 60;
  }
  if (!go && Math.abs(ahead) < 3) ahead = 0;
  if (car.b) car.b -= 1;
  car.vx = ahead * fx - slide * fy; car.vy = ahead * fy + slide * fx;
  car.x += car.vx / 60; car.y += car.vy / 60;

  if (Math.abs(side) > WALL) {
    const out = Math.sign(side), nx = -at.dy * out, ny = at.dx * out, over = Math.abs(side) - WALL, into = car.vx * nx + car.vy * ny;
    car.x -= nx * over; car.y -= ny * over;
    if (into > 0) { car.vx = (car.vx - nx * into * 1.35) * .98; car.vy = (car.vy - ny * into * 1.35) * .98; }
  }
}

/** Pushes apart cars that touch. */
function bump(cars) {
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j];
    let dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy);
    if (far >= CAR * 2 || Math.abs(a.z - b.z) > 22) continue;
    if (far < .01) { dx = 1; dy = 0; far = 1; }
    dx /= far; dy /= far;
    const over = (CAR * 2 - far) / 2, closing = (a.vx - b.vx) * dx + (a.vy - b.vy) * dy;
    a.x -= dx * over; a.y -= dy * over; b.x += dx * over; b.y += dy * over;
    if (closing <= 0) continue;
    const hit = closing * .8;
    a.vx -= dx * hit; a.vy -= dy * hit; b.vx += dx * hit; b.vy += dy * hit;
  }
}

/** Where a rolling meatball is, 1/60 second later. It follows the road. */
function roll(thing, track) {
  const { points } = track, count = points.length;
  thing.f = (thing.f + 860 / 60 / SPACING) % count;
  const i = Math.floor(thing.f), t = thing.f - i, p = points[i], q = points[(i + 1) % count];
  thing.x = p.x + (q.x - p.x) * t - p.dy * thing.side; thing.y = p.y + (q.y - p.y) * t + p.dx * thing.side;
  thing.z = floorAt(track, thing.f, thing.side);
}
// --- shared: end ---
