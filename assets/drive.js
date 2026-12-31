// How cars drive, and the tracks. The screen uses this to move cars at once, without waiting for the server.
// server.js has the same lines, because the rules are one file. Change both, or `node test.js` complains.
"use strict";
// --- shared: start ---
const STEPS = 3, TICK_MS = 50; // Three steps of 1/60 second in every tick
const GRID = 4; // Bots fill the places up to this many cars
const LAPS = 3, HALF = 64, WALL = 104, SPACING = 40, CAR = 17; // Half the road, how far the carpet goes, and a car's radius
const RUG = { w: 3000, h: 2000 };

// Corners of each track. The road is a smooth loop through them. The line is at the second corner, on a straight that
// goes up the screen, so that the Up key is also the way the cars set off.
const TRACKS = [
  { name: "Bedroom Bends", pads: [[.17, 20], [.6, -20]], corners: [[300, 1400], [300, 900], [340, 520], [700, 310], [1080, 560], [1450, 290], [1960, 460], [2100, 860], [2560, 980], [2700, 1420], [2200, 1720], [1450, 1660], [800, 1720], [400, 1690]] },
  { name: "Sock Drawer", pads: [[.1, 0], [.45, 25], [.77, -25]], corners: [[300, 1300], [300, 860], [330, 520], [620, 300], [1300, 270], [2050, 300], [2650, 330], [2720, 750], [2250, 880], [1750, 720], [1300, 900], [1500, 1240], [2050, 1260], [2600, 1330], [2560, 1730], [2000, 1740], [1300, 1700], [760, 1740], [380, 1660]] },
  { name: "Under the Bed", pads: [[.15, 0], [.5, 20], [.92, -20]], corners: [[300, 1400], [300, 900], [290, 480], [500, 250], [760, 460], [720, 880], [780, 1260], [1040, 1240], [1130, 820], [1300, 420], [1800, 280], [2420, 250], [2720, 520], [2400, 760], [1800, 800], [1520, 1080], [1800, 1320], [2200, 1180], [2640, 1180], [2700, 1560], [2250, 1720], [1500, 1740], [800, 1720], [400, 1680]] },
].map((track) => {
  const c = track.corners, fine = [];
  for (let i = 0; i < c.length; i++) {
    const a = c[i], b = c[(i + 1) % c.length], d = c[(i + 2) % c.length], e = c[(i + 3) % c.length];
    for (let s = 0; s < 12; s++) {
      const t = s / 12, on = (n) => .5 * (2 * b[n] + (d[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * d[n] - e[n]) * t * t + (3 * b[n] - a[n] - 3 * d[n] + e[n]) * t * t * t);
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
  for (let n = 0; n < 24; n++) {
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
  });
  return { name: track.name, points, pads: track.pads.map(([where, side]) => ({ k: Math.round(where * count), side })) };
});

/** Moves a car by 1/60 second. `go` and `turn` are from -1 to 1. */
function step(car, go, turn, track) {
  const { points, pads } = track, count = points.length;
  // The nearest point is always close to the last one, so nobody can skip part of the track.
  let near = 0, least = Infinity;
  for (let j = -3; j <= 3; j++) {
    const q = points[(car.k + j + count) % count], far = (car.x - q.x) ** 2 + (car.y - q.y) ** 2;
    if (far < least) { least = far; near = j; }
  }
  car.k = (car.k + near + count) % count;
  car.p += near;
  const at = points[car.k], side = (car.y - at.y) * at.dx - (car.x - at.x) * at.dy, off = Math.abs(side) > HALF;
  for (const pad of pads) if (Math.abs(car.k - pad.k) < 2 && Math.abs(side - pad.side) < 34) car.b = 55;

  const speed = car.vx * Math.cos(car.a) + car.vy * Math.sin(car.a);
  // With the pedal down, a car that is stuck against the edge can still turn away.
  const grip = go > 0 && speed > -40 ? Math.max(speed, 60) : speed;
  car.s += (turn - car.s) * .2;
  car.a += car.s * 3 / 60 * Math.max(-1, Math.min(1, grip / 150));
  const fx = Math.cos(car.a), fy = Math.sin(car.a);
  let ahead = car.vx * fx + car.vy * fy, slide = car.vy * fx - car.vx * fy;
  const push = go > 0 ? go * 330 : ahead > 0 ? go * 640 : go * 190;
  ahead += (push + (car.b ? 280 : 0) - ahead * (off && !car.b ? 1.9 : .77)) / 60;
  slide *= 1 - (off ? 3.5 : 7) / 60;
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
    if (far >= CAR * 2) continue;
    if (far < .01) { dx = 1; dy = 0; far = 1; }
    dx /= far; dy /= far;
    const over = (CAR * 2 - far) / 2, closing = (a.vx - b.vx) * dx + (a.vy - b.vy) * dy;
    a.x -= dx * over; a.y -= dy * over; b.x += dx * over; b.y += dy * over;
    if (closing <= 0) continue;
    const hit = closing * .8;
    a.vx -= dx * hit; a.vy -= dy * hit; b.vx += dx * hit; b.vy += dy * hit;
  }
}
// --- shared: end ---
