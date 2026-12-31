// Rug Rally. Up to 8 toy cars race three laps around a road rug. Bots fill the grid when there are few of you.
// The server moves every car. The screen runs the same driving code, so your own car answers at once.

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

const COUNTDOWN = 3600, CLOSING = 25_000, LONGEST = 240_000;
const BOTS = ["Beep", "Zoomba", "Crumbs"];
const round = (n, to) => Math.round(n * to) / to;
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Two cars in each row, behind the line. */
function place(car, slot, track) {
  const count = track.points.length, back = 2 + slot * 1.5, k = count - Math.ceil(back), at = track.points[k], side = slot % 2 ? 28 : -28;
  Object.assign(car, {
    x: at.x - at.dy * side, y: at.y + at.dx * side, a: Math.atan2(at.dy, at.dx), vx: 0, vy: 0, s: 0, b: 0, k, p: k - count,
    go: 0, turn: 0, laps: 0, lapAt: 0, best: null, ms: null,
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
  for (let i = 0; i < GRID - ids.length; i++) state.cars["bot" + i] = { name: BOTS[i], colour: freeColour(state), bot: true, skill: .96 - i * .04, lane: [-22, 24, 0][i] };
  for (const id of ids) state.cars[id] = { ...state.people[id], bot: false };
  Object.values(state.cars).forEach((car, slot) => place(car, slot, TRACKS[state.track]));
  Object.assign(state, { phase: "count", clock: COUNTDOWN, time: 0, round: state.round + 1, results: null });
}

function lobby(state) {
  Object.assign(state, { phase: "lobby", clock: 0, time: 0, cars: {}, results: null, round: state.round + 1 });
}

/** Steers for a place further along the road. Bots drive like this, and so does everyone after the finish. */
function autopilot(car, track, skill, lane) {
  const speed = Math.hypot(car.vx, car.vy), { points } = track, at = points[(car.k + 3 + Math.floor(speed / 110)) % points.length];
  const off = wrap(Math.atan2(at.y + at.dx * lane - car.y, at.x - at.dy * lane - car.x) - car.a);
  car.turn = round(Math.max(-1, Math.min(1, off * 3)), 100);
  car.go = Math.abs(off) > .5 && speed > 240 ? 0 : skill;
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
  state.results = ranking(state).map(({ id, car }) => ({ id, name: car.name, bot: car.bot, colour: car.colour, ms: car.ms, best: car.best }));
}

function tick(state) {
  const track = TRACKS[state.track], cars = Object.values(state.cars), racing = state.phase === "race";
  if (state.phase === "count" && (state.clock -= TICK_MS) <= 0) Object.assign(state, { phase: "race", clock: 0 });

  for (const id of Object.keys(state.wheel)) {
    const wheel = state.wheel[id], car = state.cars[id];
    if (wheel.n !== null) wheel.n += 1;
    wheel.quiet += 1;
    while (wheel.next.length && wheel.next[0][0] <= wheel.n) [, wheel.go, wheel.turn] = wheel.next.shift();
    if (wheel.quiet > 30) wheel.go = wheel.turn = 0; // Their connection is gone, so let the car roll.
    if (car) { car.go = wheel.go; car.turn = wheel.turn; }
  }
  const lead = racing ? Math.max(...cars.filter((c) => !c.bot).map((c) => c.p)) : 0;
  for (const car of cars) {
    if (state.phase === "count") car.go = car.turn = 0;
    else if (state.phase === "results" || car.ms !== null) autopilot(car, track, .5, 0);
    else if (car.bot) autopilot(car, track, car.skill - (car.p > lead + 14 ? .1 : 0), car.lane); // Bots wait a little, so it stays close.
  }

  for (let i = 0; i < STEPS; i++) {
    if (racing) state.time += 1;
    for (const car of cars) {
      step(car, car.go, car.turn, track);
      if (!racing || car.ms !== null || car.p < (car.laps + 1) * track.points.length) continue;
      const now = Math.round(state.time * 1000 / 60), lap = now - car.lapAt, record = state.records[state.track];
      car.laps += 1;
      car.lapAt = now;
      if (!car.best || lap < car.best) car.best = lap;
      if (!car.bot && (!record || lap < record.ms)) state.records[state.track] = { name: car.name, ms: lap };
      if (car.laps < LAPS) continue;
      car.ms = now;
      if (!state.clock) state.clock = CLOSING;
    }
    bump(cars);
  }
  for (const car of cars) {
    for (const key of ["x", "y", "vx", "vy"]) car[key] = round(car[key], 100);
    car.a = round(wrap(car.a), 10_000);
    car.s = round(car.s, 1000);
  }

  if (!racing) return;
  // The others get a little longer once somebody finishes.
  if (state.clock && (state.clock -= TICK_MS) <= 0) return finish(state);
  if (cars.every((c) => c.bot || c.ms !== null) || state.time * 1000 / 60 > LONGEST) finish(state);
}

export default {
  api: 1,
  players: { min: 1, max: 8 },
  tickRate: 20,

  setup() {
    // `people` is everyone in the room. `cars` is who is in this race, bots too. Nothing drives in the lobby.
    // `wheel` is what each person is doing with the controls. `n` counts their ticks, see onMessage.
    return { phase: "lobby", track: 0, round: 0, clock: 0, time: 0, late: 0, people: {}, cars: {}, wheel: {}, results: null, records: TRACKS.map(() => null) };
  },

  onJoin(state, player) {
    if (state.people[player.id]) return;
    state.people[player.id] = { name: player.name, colour: freeColour(state) };
    state.wheel[player.id] = { n: null, quiet: 0, go: 0, turn: 0, next: [] };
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
      const { n, go, turn } = msg;
      if (!Number.isInteger(n) || n < 0 || n > 1e9) ctx.reject("Unknown time");
      if (![-1, 0, 1].includes(go) || ![-1, 0, 1].includes(turn)) ctx.reject("Unknown steering");
      // The screen numbers its ticks and says in which one the controls changed. Here, their ticks run a little later,
      // so the change happens in the same tick on both sides, even when messages do not arrive evenly.
      const early = wheel.n === null ? -1 : n - wheel.n;
      if (early < 0 || early > 5) { wheel.n = n - 2; wheel.next = []; }
      if (wheel.next.length < 8) wheel.next.push([n, go, turn]);
      wheel.quiet = 0;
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

  onTick(state, dt) {
    // Ticks are never exactly 50 ms apart, so keep what is left for the next one. After a long stop, carry on from here.
    state.late = Math.min(state.late + dt, TICK_MS * 4);
    while (state.late >= TICK_MS - 10) { tick(state); state.late -= TICK_MS; }
  },

  view(state, player) {
    const { phase, track, round, clock, time, people, cars, results, records } = state;
    return { phase, track, round, clock, time, people, cars, results, records, n: (player && state.wheel[player.id]?.n) ?? null };
  },
};
