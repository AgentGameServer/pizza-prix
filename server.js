// Pizza Prix. Up to 8 pizza karts race three laps through a giant parlor. Bots fill the grid when there are few of you.
// The server moves every car. The screen runs the same driving code, so your own car answers at once.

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

const COUNTDOWN = 3600, CLOSING = 25_000, LONGEST = 300_000;
const BOTS = ["Gnocchi", "Nonna", "Pesto", "Ravioli", "Basilio"], LANES = [-34, 36, 0, -58, 58];
const BOX_BACK = 30, SPIN = 58, SAFE = 100, SHIELD = 480; // Ticks until a box is back, and steps for the others
const round = (n, to) => Math.round(n * to) / to;
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Two cars in each row, behind the line. */
function place(car, slot, track) {
  const count = track.points.length, back = 2 + slot * 1.5, k = count - Math.ceil(back), at = track.points[k], side = slot % 2 ? 36 : -36;
  Object.assign(car, {
    x: at.x - at.dy * side, y: at.y + at.dx * side, z: at.z, a: Math.atan2(at.dy, at.dx), vx: 0, vy: 0, vz: 0, air: 0, s: 0, b: 0, d: 0, c: 0, k, p: k - count,
    spin: 0, safe: 0, shield: 0, item: null, wait: 0, go: 0, turn: 0, drift: 0, laps: 0, lapAt: 0, best: null, ms: null,
  });
}

function freeColour(state) {
  const used = [...Object.values(state.people), ...Object.values(state.cars)].map((c) => c.colour);
  let colour = 0;
  while (used.includes(colour)) colour++;
  return colour;
}

function line(state) { // Puts everyone in the lobby on the grid for a new race
  state.cars = {};
  const ids = Object.keys(state.people);
  // Bots go first, so that people have someone to overtake.
  for (let i = 0; i < GRID - ids.length; i++) state.cars["bot" + i] = { name: BOTS[i], colour: freeColour(state), bot: true, skill: .98 - i * .025, lane: LANES[i] };
  for (const id of ids) state.cars[id] = { ...state.people[id], bot: false };
  Object.values(state.cars).forEach((car, slot) => place(car, slot, TRACKS[state.track]));
  Object.assign(state, { phase: "count", clock: COUNTDOWN, time: 0, round: state.round + 1, results: null, things: [], boxes: TRACKS[state.track].boxes.map(() => 0) });
}

function lobby(state) {
  Object.assign(state, { phase: "lobby", clock: 0, time: 0, cars: {}, things: [], boxes: [], results: null, round: state.round + 1 });
}

/** Steers for a place further along the road. Bots drive like this, and so does everyone after the finish. */
function autopilot(car, track, skill, lane) {
  const speed = Math.hypot(car.vx, car.vy), { points } = track, at = points[(car.k + 3 + Math.floor(speed / 110)) % points.length];
  const off = wrap(Math.atan2(at.y + at.dx * lane - car.y, at.x - at.dy * lane - car.x) - car.a);
  car.turn = round(Math.max(-1, Math.min(1, off * 3)), 100);
  car.go = Math.abs(off) > .6 && speed > 300 ? 0 : skill;
  car.drift = 0;
}

const reach = (car, track) => { // How far along the track, for who is ahead
  const at = track.points[car.k];
  return car.p + ((car.x - at.x) * at.dx + (car.y - at.y) * at.dy) / SPACING;
};
const ranking = (state) => Object.keys(state.cars).map((id) => ({ id, car: state.cars[id], far: reach(state.cars[id], TRACKS[state.track]) }))
  .sort((a, b) => (a.car.ms ?? Infinity) - (b.car.ms ?? Infinity) || b.far - a.far || 0);

function finish(state) {
  state.phase = "results";
  state.clock = 0;
  state.things = [];
  state.results = ranking(state).map(({ id, car }) => ({ id, name: car.name, bot: car.bot, colour: car.colour, ms: car.ms, best: car.best }));
}

// --- Items ---
/** The further behind, the better the item. */
function pick(state, id, ctx) {
  const order = ranking(state), back = order.findIndex((r) => r.id === id) / Math.max(1, order.length - 1), luck = ctx.random();
  if (luck < .15 + back * .4) return "chilli";
  if (luck < .4 + back * .45) return "meatball";
  return luck < .8 ? "oil" : "mozzarella";
}

function use(state, id) {
  const car = state.cars[id], track = TRACKS[state.track], { item } = car, at = track.points[car.k];
  if (!item || car.spin) return;
  car.item = null;
  if (item === "chilli") car.b = 100;
  if (item === "mozzarella") car.shield = SHIELD;
  const side = Math.max(-HALF, Math.min(HALF, (car.y - at.y) * at.dx - (car.x - at.x) * at.dy));
  if (item === "meatball") state.things.push({ id: ++state.made, kind: "meatball", own: id, f: car.k, side: round(side, 10), x: car.x, y: car.y, z: car.z, left: 260 });
  if (item === "oil") {
    const x = car.x - Math.cos(car.a) * 46, y = car.y - Math.sin(car.a) * 46;
    state.things.push({ id: ++state.made, kind: "oil", own: id, x: round(x, 10), y: round(y, 10), z: round(floorAt(track, car.k - 1, side), 10), left: 2400 });
  }
  if (state.things.length > 24) state.things.shift();
}

function items(state, ctx) { // Once in each step
  const track = TRACKS[state.track], ids = Object.keys(state.cars);
  for (const thing of state.things) {
    thing.left -= 1;
    if (thing.kind === "meatball") {
      roll(thing, track);
      // Rolls towards the lane of the next car.
      const next = ids.map((id) => state.cars[id]).find((c) => c.ms === null && c !== state.cars[thing.own] && (c.k - thing.f + track.points.length) % track.points.length < 9);
      if (next) { const p = track.points[next.k], lane = (next.y - p.y) * p.dx - (next.x - p.x) * p.dy; thing.side += Math.max(-1.6, Math.min(1.6, lane - thing.side)); }
    }
    for (const id of ids) {
      const car = state.cars[id];
      if (thing.left <= 0 || car.ms !== null || Math.abs(car.z - thing.z) > 24 || Math.hypot(car.x - thing.x, car.y - thing.y) > CAR + 13) continue;
      if (thing.own === id && (thing.kind === "meatball" || thing.left > 2340)) continue; // Not your own, right away
      thing.left = 0;
      if (car.shield) { car.shield = 0; car.safe = 40; } else if (!car.safe) Object.assign(car, { spin: SPIN, safe: SPIN + SAFE, b: 0, d: 0, c: 0, by: state.cars[thing.own]?.name ?? null, with: thing.kind });
    }
  }
  state.things = state.things.filter((t) => t.left > 0);
  track.boxes.forEach((box, i) => {
    if (state.boxes[i]) return;
    for (const id of ids) {
      const car = state.cars[id];
      if (car.item || car.ms !== null || Math.hypot(car.x - box.x, car.y - box.y) > CAR + 15 || car.z - box.z > 40) continue;
      state.boxes[i] = BOX_BACK;
      car.item = pick(state, id, ctx);
      car.wait = 25 + Math.floor(ctx.random() * 90);
      break;
    }
  });
}

function tick(state, ctx) {
  const track = TRACKS[state.track], cars = Object.values(state.cars), racing = state.phase === "race";
  if (state.phase === "count" && (state.clock -= TICK_MS) <= 0) Object.assign(state, { phase: "race", clock: 0 });

  for (const id of Object.keys(state.wheel)) {
    const wheel = state.wheel[id], car = state.cars[id];
    if (wheel.n !== null) wheel.n += 1;
    wheel.quiet += 1;
    while (wheel.next.length && wheel.next[0][0] <= wheel.n) [, wheel.go, wheel.turn, wheel.drift] = wheel.next.shift();
    if (wheel.quiet > 30) wheel.go = wheel.turn = wheel.drift = 0; // Their connection is gone, so let the car roll.
    if (car) { car.go = wheel.go; car.turn = wheel.turn; car.drift = wheel.drift; }
  }
  const lead = racing ? Math.max(...cars.filter((c) => !c.bot).map((c) => c.p)) : 0;
  for (const id of Object.keys(state.cars)) {
    const car = state.cars[id];
    if (state.phase === "count") car.go = car.turn = car.drift = 0;
    else if (state.phase === "results" || car.ms !== null) autopilot(car, track, .5, 0);
    else if (car.bot) { // Bots wait a little for people, and hurry when they are behind, so it stays close.
      autopilot(car, track, car.skill + (car.p > lead + 16 ? -.12 : car.p < lead - 20 ? .1 : 0), car.lane);
      if (racing && car.item && (car.wait -= 1) <= 0) use(state, id);
    }
  }
  if (racing) for (let i = 0; i < state.boxes.length; i++) if (state.boxes[i]) state.boxes[i] -= 1;

  for (let i = 0; i < STEPS; i++) {
    if (racing) state.time += 1;
    for (const car of cars) {
      step(car, car.go, car.turn, car.drift, track);
      if (!racing || car.ms !== null || car.p < (car.laps + 1) * track.points.length) continue;
      const now = Math.round(state.time * 1000 / 60), lap = now - car.lapAt, record = state.records[state.track];
      car.laps += 1;
      car.lapAt = now;
      if (!car.best || lap < car.best) car.best = lap;
      if (!car.bot && (!record || lap < record.ms)) state.records[state.track] = { name: car.name, ms: lap };
      if (car.laps < LAPS) continue;
      car.ms = now;
      car.item = null;
      if (!state.clock) state.clock = CLOSING;
    }
    bump(cars);
    if (racing) items(state, ctx);
  }
  if (!racing) return;
  if (state.clock && (state.clock -= TICK_MS) <= 0) return finish(state);
  // When all the people are in, bots that are close get a moment to finish too.
  if (cars.every((c) => c.bot || c.ms !== null)) state.clock = Math.min(state.clock, 4000);
  if (cars.every((c) => c.ms !== null) || state.time * 1000 / 60 > LONGEST) finish(state);
}

// What a screen needs to know about a car, with short numbers to keep messages small.
const show = (car) => {
  const seen = {};
  for (const key in car) if (!["skill", "lane", "wait", "lapAt", "best"].includes(key)) seen[key] = typeof car[key] === "number" && !Number.isInteger(car[key]) ? round(car[key], key === "a" || key === "s" ? 10_000 : 100) : car[key];
  return seen;
};

export default {
  api: 1,
  players: { min: 1, max: 8 },
  tickRate: 20,

  setup() {
    // `people` is everyone in the room. `cars` is who is in this race, bots too. Nothing drives in the lobby.
    // `wheel` is what each person is doing with the controls. `n` counts their ticks, see onMessage.
    // `things` are meatballs and olive oil on the road. `boxes` says how many ticks until each pizza box is back.
    return { phase: "lobby", track: 0, round: 0, clock: 0, time: 0, late: 0, made: 0, people: {}, cars: {}, wheel: {}, things: [], boxes: [], results: null, records: TRACKS.map(() => null) };
  },

  onJoin(state, player) {
    if (state.people[player.id]) return;
    state.people[player.id] = { name: player.name, colour: freeColour(state) };
    state.wheel[player.id] = { n: null, quiet: 0, go: 0, turn: 0, drift: 0, next: [] };
  },

  onLeave(state, player) {
    delete state.people[player.id];
    delete state.cars[player.id];
    delete state.wheel[player.id];
    // Bots do not race on their own.
    if ((state.phase === "count" || state.phase === "race") && Object.values(state.cars).every((c) => c.bot)) lobby(state);
  },

  onMessage(state, player, msg, ctx) {
    const wheel = state.wheel[player.id];
    if (!wheel) ctx.reject("You are not in this race");
    if (!msg || typeof msg !== "object") ctx.reject("Unknown move");

    if (msg.type === "drive") {
      const { n, go, turn, drift } = msg;
      if (!Number.isInteger(n) || n < 0 || n > 1e9) ctx.reject("Unknown time");
      if (![-1, 0, 1].includes(go) || ![-1, 0, 1].includes(turn) || ![0, 1].includes(drift)) ctx.reject("Unknown steering");
      // The screen numbers its ticks and says in which one the controls changed. Here, their ticks run a little later,
      // so the change happens in the same tick on both sides, even when messages do not arrive evenly.
      const early = wheel.n === null ? -1 : n - wheel.n;
      if (early < 0 || early > 5) { wheel.n = n - 2; wheel.next = []; }
      if (wheel.next.length < 8) wheel.next.push([n, go, turn, drift]);
      wheel.quiet = 0;
      return;
    }
    if (msg.type === "use") { // Pressing it too late is no mistake, so it is not rejected.
      if (state.phase === "race" && state.cars[player.id]) use(state, player.id);
      return;
    }
    const waiting = state.phase === "lobby" || state.phase === "results";
    if (msg.type === "start") {
      if (!waiting) ctx.reject("The race is already on");
      line(state);
    } else if (msg.type === "join") {
      if (waiting) ctx.reject("There is no race to join");
      if (state.cars[player.id]) ctx.reject("You are in this race");
      // In the middle of a race, they start at the back and drive along.
      const car = { ...state.people[player.id], bot: false };
      place(car, Object.keys(state.cars).length, TRACKS[state.track]);
      car.lapAt = Math.round(state.time * 1000 / 60);
      state.cars[player.id] = car;
    } else if (msg.type === "track") {
      if (!Number.isInteger(msg.track) || !TRACKS[msg.track]) ctx.reject("Unknown track");
      if (!waiting) ctx.reject("Pick a track after this race");
      if (msg.track === state.track && state.phase === "lobby") return;
      state.track = msg.track;
      lobby(state);
    } else ctx.reject("Unknown move");
  },

  onTick(state, dt, ctx) {
    // Ticks are never exactly 50 ms apart, so keep what is left for the next one. After a long stop, carry on from here.
    state.late = Math.min(state.late + dt, TICK_MS * 4);
    while (state.late >= TICK_MS - 10) { tick(state, ctx); state.late -= TICK_MS; }
  },

  view(state, player) {
    const { phase, track, round, clock, time, people, results, records, boxes } = state, cars = {};
    for (const id in state.cars) cars[id] = show(state.cars[id]);
    const things = state.things.map(({ id, kind, f, side, x, y, z }) => (kind === "meatball" ? { id, kind, f, side } : { id, kind, x, y, z }));
    return { phase, track, round, clock, time, people, cars, things, boxes: boxes.map((b) => (b ? 0 : 1)).join(""), results, records, n: (player && state.wheel[player.id]?.n) ?? null };
  },
};
