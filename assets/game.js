"use strict";
// Your car must answer at once, but the server decides where everyone is. So this screen drives ahead: it moves all the
// cars with the same code as the server, and when the server's news arrives, it starts from that and drives the last
// moments again. Small differences are blended away.
const stage = el("stage"), hud = el("hud"), pen = hud.getContext("2d"), map = el("map"), mapPen = map.getContext("2d");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, touch = matchMedia("(pointer: coarse)");
const PLACES = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th", "13th"];
// Every item waits until you use it. `does` is what the screen promises.
const ITEMS = {
  chilli: { name: "Chilli", does: "Go fast", art: '<path d="M9 12c8-3 17 0 21 6 4 7 2 15-5 21 1-9-2-13-9-15-5-1-9-6-7-12z" fill="#e0231a" stroke="#5b0f0a" stroke-width="2" stroke-linejoin="round"/><path d="M10 13c-2-3-2-6 1-9" stroke="#3c8a35" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M15 17c6 0 10 3 12 8" stroke="#ff9a86" stroke-width="2.5" fill="none" stroke-linecap="round"/>' },
  meatball: { name: "Meatball", does: "Hit the car ahead", art: '<circle cx="20" cy="24" r="14" fill="#8a4a26" stroke="#3a1a0c" stroke-width="2"/><path d="M7 20c4-9 20-12 26-1-4 3-6-1-9 2s-6 0-8 2-6 1-9-3z" fill="#d42a1a"/><circle cx="16" cy="30" r="1.5" fill="#4c8a34"/><circle cx="25" cy="28" r="1.5" fill="#4c8a34"/><path d="M20 7V1m-5 5 5-5 5 5" stroke="#3a1a0c" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' },
  oil: { name: "Olive oil", does: "Spill it behind you", art: '<path d="M16 3h8v9c6 4 7 8 7 13v11H9V25c0-5 1-9 7-13z" fill="#a9a51f" stroke="#3b3a08" stroke-width="2" stroke-linejoin="round"/><rect x="15" y="1" width="10" height="5" rx="1.5" fill="#c99a5c" stroke="#3b3a08" stroke-width="1.5"/><rect x="10" y="22" width="20" height="9" fill="#fff3dc"/><path d="M10 24h20" stroke="#c8231b" stroke-width="2.5"/><path d="M10 29h20" stroke="#2d7a37" stroke-width="2.5"/>' },
  mozzarella: { name: "Mozzarella", does: "Block one hit", art: '<path d="M20 3l15 5v12c0 9-7 15-15 18C12 35 5 29 5 20V8z" fill="#fffbee" stroke="#8a7a56" stroke-width="2" stroke-linejoin="round"/><path d="M12 12c3-3 7-3 9-2" stroke="#e8d9b0" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M13 20l5 5 9-10" stroke="#2d7a37" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' },
};
const clock = (ms) => `${Math.floor(ms / 60_000)}:${(ms / 1000 % 60).toFixed(2).padStart(5, "0")}`;

let view = null, me = null, players = [];
let cars = {};        // Where the cars are on this screen, by ID
let things = [];      // Meatballs and oil
let steps = 0;        // Steps driven on this screen. Three make a tick, as on the server
let spare = 0, last = 0, shownGo = 0, inside = true, flight = 0, backwards = 0;
let sent = { n: -100, go: 0, turn: 0, drift: 0 };
const pressed = new Map(), wheel = []; // What is held down, and what the controls were in each recent tick
const cam = { x: 0, y: 0, z: 0, a: 0, pitch: 0, lean: 0, wide: 1.1, set: false };
const looks = new Map();               // How each car leans and rolls, only for the eye
let dust = [], shake = 0, told = null, toldAt = 0, heldSince = 0;

const mine = () => view && me && cars[me];
const driving = (car) => view.phase === "race" && car.ms === null;
const engine = View3D(stage), world = engine && World(engine);

// --- Driving ahead ---
function sample(n) {
  const held = [...pressed.values()], sum = (key) => Math.sign(held.reduce((total, c) => total + (c[key] || 0), 0)), brake = held.some((c) => c.go < 0);
  // With thumbs, the car goes by itself, so there is one button less to hold.
  const now = { n, go: brake ? -1 : touch.matches ? 1 : sum("go"), turn: sum("turn"), drift: held.some((c) => c.drift) ? 1 : 0 };
  wheel[n % 64] = now;
  if (now.go === sent.go && now.turn === sent.turn && now.drift === sent.drift && n - sent.n < 10) return;
  sent = now;
  Room.send({ type: "move", id: n, msg: { type: "drive", ...now } });
}

function advance() {
  const track = TRACKS[view.track], n = Math.floor(steps / STEPS), all = Object.values(cars);
  for (const id in cars) {
    const car = cars[id], hands = id === me && driving(car) && wheel[n % 64]?.n === n ? wheel[n % 64] : car;
    car.was = [car.x, car.y, car.a, car.z];
    if (view.phase === "count") step(car, 0, 0, 0, track);
    else step(car, hands.go, hands.turn, hands.drift, track);
  }
  bump(all);
  steps += 1;
}

const turnTo = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

function news(m) {
  const before = cars, old = view, fresh = !view || view.round !== m.view.round;
  if (fresh || me !== m.me) { dust = []; cam.set = false; looks.clear(); }
  view = m.view; me = m.me; players = m.players;
  cars = {};
  for (const id in view.cars) cars[id] = { ...view.cars[id], id };
  if (!fresh) notice(old);

  const from = things;
  things = view.things.map((t) => { if (t.kind === "meatball") { roll(t, TRACKS[view.track]); const had = from.find((o) => o.id === t.id); if (had) { t.err = [had.x - t.x, had.y - t.y]; if (Math.hypot(...t.err) > 150) t.err = null; } } return t; });

  if (me && view.n !== null) {
    const n = Math.floor(steps / STEPS);
    // The server is ahead of this screen, or far behind it, such as after switching tabs. Set the clock again.
    if (view.n > n || n - view.n > 30) { steps = (view.n + 3) * STEPS; wheel.length = 0; sent.n = -100; }
    const until = steps;
    for (steps = (view.n + 1) * STEPS; steps < until;) advance();
    steps = until;
  }
  for (const id in cars) {
    const car = cars[id], was = before[id];
    car.err = [0, 0, 0, 0];
    if (!was || fresh) continue;
    const err = [was.x + was.err[0] - car.x, was.y + was.err[1] - car.y, turnTo(was.a + was.err[2] - car.a), was.z + was.err[3] - car.z];
    if (Math.hypot(err[0], err[1]) < 250) car.err = err;
  }
}

const say = (text) => { told = text; toldAt = performance.now(); };

/** Sounds and words for what changed since the last news. */
function notice(old) {
  const car = view.cars[me], was = old.cars[me];
  if (view.phase === "race" && old.phase === "count") Sound.play("go");
  else if (view.phase === "count" && Math.ceil(view.clock / 1000) < Math.ceil(old.clock / 1000) && view.clock < 3000) Sound.play("beep");
  if (!car || !was) return;
  if (car.item && !was.item) { Sound.play("item"); heldSince = performance.now(); }
  if (!car.item && was.item && car.ms === null) Sound.play("use");
  if (car.spin > was.spin) {
    Sound.play("spin"); if (!calm) shake = 1;
    say(car.with === "oil" ? (car.by && car.by !== car.name ? `You slipped on ${car.by}’s oil!` : "You slipped!") : `${car.by ?? "Someone"}’s meatball got you!`);
  } else if (was.shield > 20 && !car.shield) { Sound.play("pop"); say("Saved by the mozzarella!"); }
  if (car.laps > was.laps) { Sound.play(car.ms === null ? "lap" : "finish"); if (car.laps === LAPS - 1) say("Last lap!"); }
  for (const id in view.cars) if (id !== me && view.cars[id].spin > (old.cars[id]?.spin ?? 99) && view.cars[id].by === car.name) say(`You got ${view.cars[id].name}!`);
}

// --- Drawing ---
const puff = (x, y, z, fill, size, up = 30, wide = 60, life = .5) => { if (dust.length < 260) dust.push({ x, y, z, vx: (Math.random() - .5) * wide, vy: (Math.random() - .5) * wide, vz: Math.random() * up, age: 0, life, size, fill }); };

function effects(car, look, dt) {
  const [x, y, a, z] = car.at, back = (side, far = 20) => [x - Math.cos(a) * far - Math.sin(a) * side, y - Math.sin(a) * far + Math.cos(a) * side, z + 4], speed = Math.hypot(car.vx, car.vy);
  const p = TRACKS[view.track].points[car.k], off = Math.abs((y - p.y) * p.dx - (x - p.x) * p.dy) > HALF + 6, some = (rate) => Math.random() < dt * rate * (calm ? .3 : 1);
  if (car.id === me) {
    const level = car.c > SPARK[1] ? 2 : car.c > SPARK[0] ? 1 : 0;
    if (level > look.level) Sound.play("charge");
    if (car.b > look.b + 3) Sound.play("boost");
    if (look.air > 14 && !car.air) { Sound.play("land"); if (!calm) shake = Math.max(shake, .5); }
    look.level = level;
  }
  look.b = car.b;
  if (look.air > 10 && !car.air) for (let i = 0; i < 14; i++) puff(...back((i - 7) * 3, 0), "#fffaf0", 2.5, 30, 160);
  look.air = car.air;
  if (car.air) return;
  if (car.d) for (const side of [-13, 13]) if (some(60)) puff(...back(side), car.c > SPARK[1] ? "#6dff8e" : car.c > SPARK[0] ? "#ffd23c" : "#fff6e2", car.c > SPARK[0] ? 2 : 1.5, 60, 90, .35);
  if (car.b) for (const side of [-4, 4]) if (some(70)) puff(...back(side, 27).map((v, i) => v + (i === 2 ? 5 : 0)), ["#ffe14a", "#ff8a1f", "#ff4b3e"][Math.floor(Math.random() * 3)], 3.5, 16, 30, .3);
  if (off && speed > 80 && some(45)) puff(...back((Math.random() - .5) * 30), THEMES[view.track].verge, 3, 60, 80);
  if (car.spin && some(50)) puff(x, y, z + 34, ["#ffe14a", "#ffffff"][Math.floor(Math.random() * 2)], 2.5, 40, 120, .4);
}

let slow = 0, sharp = 1; // Fewer pixels on a slow computer or phone
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.25, (now - last) / 1000);
  last = now;
  if (!view) return;
  slow += ((dt > .026 ? 1 : dt < .019 ? -.4 : 0) - slow * .01) * (dt < .2 ? 1 : 0);
  if (slow > 45 && sharp > .5) { if (engine && !engine.simple) engine.simple = true; else sharp *= .8; slow = 0; }
  const track = TRACKS[view.track], live = Room.latest.status === "live";
  if (live) {
    spare += dt * 60;
    while (spare >= 1) {
      if (mine() && steps % STEPS === 0) sample(steps / STEPS);
      advance();
      for (const t of things) if (t.kind === "meatball") roll(t, track);
      spare -= 1;
    }
  }
  const fade = Math.exp(-dt * 9), soft = (rate) => 1 - Math.exp(-dt * rate);
  for (const id in cars) {
    const car = cars[id], [x, y, a, z] = car.was ?? [car.x, car.y, car.a, car.z];
    car.err = car.err.map((e) => e * fade);
    car.at = [x + (car.x - x) * spare + car.err[0], y + (car.y - y) * spare + car.err[1], a + turnTo(car.a - a) * spare + car.err[2], z + (car.z - z) * spare + car.err[3]];
    if (!looks.has(id)) looks.set(id, { pitch: 0, lean: 0, spin: 0, slip: 0, b: 0, air: 0, level: 0 });
    const look = looks.get(id), p = track.points[car.k], q = track.points[(car.k + 1) % track.points.length], speed = car.vx * Math.cos(car.a) + car.vy * Math.sin(car.a);
    const side = (car.y - p.y) * p.dx - (car.x - p.x) * p.dy, ramp = Math.abs(side) < RAMP.half && !car.air && track.ramps.some((k) => car.k >= k && car.k < k + RAMP.long) ? RAMP.high / RAMP.long / SPACING : 0;
    const slope = car.air > 3 ? car.vz / 900 : ((q.z - p.z) / SPACING + ramp) * (Math.cos(car.a) * p.dx + Math.sin(car.a) * p.dy);
    look.pitch += (slope - look.pitch) * soft(12);
    look.lean += ((car.air ? 0 : car.s * Math.min(1, speed / 400) * -.09) - look.lean) * soft(8);
    look.slip += (car.d * .3 - look.slip) * soft(9);
    look.spin += speed * dt / 6.4;
    effects(car, look, live ? dt : 0);
  }
  for (const d of dust) { d.age += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vz -= 90 * dt; }
  dust = dust.filter((d) => d.age < d.life);

  const order = ranked(), own = mine(), follow = own || order[0];
  shake *= Math.exp(-dt * 5);
  aim(follow, own, track, dt, now, soft);
  if (world) draw(order, own, now);
  overlay(order, dt);
  const speed = own ? Math.hypot(own.vx, own.vy) / 500 : 0, running = live && !!own && view.phase !== "results";
  Sound.drive(running, speed, own && wheel[Math.floor(steps / STEPS) % 64]?.go > 0 ? 1 : 0, own && !own.air && (own.d || own.spin) ? 1 : 0);
}

const seated = () => inside && mine() && view.phase !== "results" && cars[me].ms === null;

/** Puts the camera in your seat, behind a car, or high above the track. */
function aim(car, own, track, dt, now, soft) {
  let to;
  if (!car) { // The lobby flies along the track
    flight += dt * (calm ? 2 : 6);
    const { points } = track, count = points.length, at = (k) => { const i = Math.floor(k), t = k - i, p = points[(i + count) % count], q = points[(i + 1 + count) % count]; return [p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, p.z + (q.z - p.z) * t]; };
    const p = at(flight), q = at(flight + 9);
    to = { x: p[0], y: p[1], z: p[2] + 120, a: Math.atan2(q[1] - p[1], q[0] - p[0]), pitch: -.3, lean: 0, wide: 1.15 };
  } else {
    const [x, y, a, z] = car.at, look = looks.get(car.id), fast = calm ? 0 : Math.min(.22, Math.max(0, Math.hypot(car.vx, car.vy) - 430) / 700);
    if (car === own && seated()) {
      const [f, , up] = engine ? engine.facing(a, look.pitch, 0) : [[Math.cos(a), Math.sin(a), 0], 0, [0, 0, 1]], twist = car.spin ? (1 - Math.cos(car.spin / 58 * 2 * Math.PI)) * .16 * (calm ? 0 : 1) : 0;
      // In your seat. The view leans into the bend, and looks a little to where a drift takes you.
      Object.assign(cam, { x: x - f[0] * 12 + up[0] * 31, y: y - f[1] * 12 + up[1] * 31, z: z - f[2] * 12 + up[2] * 31, a: a + car.s * .07 + twist, pitch: look.pitch * .85 - .15, lean: calm ? 0 : look.lean * .8 });
      cam.wide += (1.2 + fast - cam.wide) * soft(6);
      if (shake > .02) { cam.z += Math.sin(now / 17) * shake * 1.5; cam.lean += Math.sin(now / 23) * shake * .04; }
      cam.set = true;
      return;
    }
    const turned = cam.set ? cam.a + turnTo(a - cam.a) * soft(6) : a;
    to = { x: x - Math.cos(turned) * 88, y: y - Math.sin(turned) * 88, z: z + 46, a: turned, pitch: look.pitch * .4 - .2, lean: 0, wide: 1.1 + fast };
    Object.assign(cam, { x: to.x, y: to.y, a: turned, lean: 0 });
  }
  const part = cam.set ? soft(7) : 1;
  if (!car) { cam.x = to.x; cam.y = to.y; cam.a += turnTo(to.a - cam.a) * (cam.set ? soft(2.5) : 1); cam.lean = 0; }
  cam.z += (to.z - cam.z) * part; cam.pitch += (to.pitch - cam.pitch) * part; cam.wide += (to.wide - cam.wide) * part;
  cam.set = true;
}

function draw(order, own, now) {
  const { meshes, room, light, fires } = world.get(view.track), track = TRACKS[view.track], { parts } = world, ratio = Math.min(devicePixelRatio, 2) * sharp, flicker = calm ? 1 : 1 + Math.sin(now / 90) * .06 + Math.sin(now / 37) * .05;
  engine.begin(cam, { ...light, firelight: light.firelight.map((c) => c * flicker) }, Math.round(innerWidth * ratio), Math.round(innerHeight * ratio));
  for (const mesh of meshes) engine.draw(mesh);
  for (const mesh of room) engine.draw(mesh, { cast: false });
  fires.forEach(([x, y, z, size], i) => engine.draw(parts.flame, { x, y, z, size: size * (calm ? 1 : 1 + Math.sin(now / 130 + i * 2) * .08), tall: calm ? 1 : 1 + Math.sin(now / 95 + i * 1.7) * .16, a: i + now / 900, cast: false }));
  const close = (p, far = 2600) => Math.hypot(p.x - cam.x, p.y - cam.y) < far;
  track.boxes.forEach((b, i) => { if (view.boxes[i] !== "0" && close(b)) engine.draw(parts.present, { x: b.x, y: b.y, z: b.z + 26 + Math.sin(now / 300 + i) * 3, a: now / 800 + i, pitch: .95 }); });
  for (const t of things) {
    if (t.err) { t.err = t.err.map((e) => e * .85); }
    if (t.kind === "meatball") engine.draw(parts.meatball, { x: t.x + (t.err?.[0] ?? 0), y: t.y + (t.err?.[1] ?? 0), z: t.z + 12, a: Math.atan2(track.points[Math.floor(t.f)].dy, track.points[Math.floor(t.f)].dx), pitch: -now / 60 });
    else engine.draw(parts.oil, { x: t.x, y: t.y, z: t.z + 1 });
  }
  const sitting = seated();
  for (const car of order) {
    const [x, y, a, z] = car.at, look = looks.get(car.id), self = car === own && sitting;
    if (!close({ x, y }, 3500)) continue;
    world.car({ x, y, z, a: a + look.slip * (self ? 0 : 1) + (self ? 0 : car.spin / 58 * Math.PI * 4), pitch: look.pitch, lean: self ? 0 : look.lean, spin: look.spin, s: car.s, bot: car.bot, face: car.colour, tint: COLOURS[car.colour % COLOURS.length] }, self);
  }
  if (view.track === 2 && !calm && dust.length < 160 && Math.random() < .5) { const a = cam.a + (Math.random() - .5) * 2, d = 150 + Math.random() * 700; dust.push({ x: cam.x + Math.cos(a) * d, y: cam.y + Math.sin(a) * d, z: cam.z - 30 + Math.random() * 200, vx: 40 + Math.random() * 50, vy: (Math.random() - .5) * 50, vz: 130, age: 0, life: 1.6, size: .7 + Math.random() * 1.1, fill: Math.random() < .5 ? "#ff8a2c" : "#ffc04a" }); } // Sparks from the fire
  engine.dots(dust.filter((d) => Math.hypot(d.x - cam.x, d.y - cam.y) > 75), .9); // Not in your face
  for (const car of order) if (car.shield && close({ x: car.at[0], y: car.at[1] })) {
    const blink = car.shield < 90 && car.shield % 20 < 10 ? .35 : 1, at = { x: car.at[0], y: car.at[1], z: car.at[3] + 14 };
    if (car === own && sitting) engine.draw(parts.glow, { ...at, z: at.z - 4, a: now / 500, size: 1.25, alpha: .6 * blink }); else engine.draw(parts.shield, { ...at, alpha: .6 * blink });
  }
  engine.end();
  document.body.classList.add("ready");
}

const far = (car) => { const p = TRACKS[view.track].points[car.k]; return car.p + ((car.x - p.x) * p.dx + (car.y - p.y) * p.dy) / SPACING; };
const ranked = () => Object.values(cars).sort((a, b) => (a.ms ?? Infinity) - (b.ms ?? Infinity) || far(b) - far(a) || 0);

// --- Words above the picture ---
const write = (id, text) => { if (el(id).textContent !== text) el(id).textContent = text; };
let listed = "", heldItem;
function overlay(order, dt) {
  const { phase } = view, car = mine(), racing = phase === "race" || phase === "count", at = car && TRACKS[view.track].points[car.k];
  for (const [name, on] of Object.entries({ racing, lobby: phase === "lobby", waiting: !racing, driving: racing && !!car && car.ms === null })) document.body.classList.toggle(name, on); // While waiting, the panel has its own invite button
  el("standings").hidden = el("lap").hidden = !racing;
  el("place").hidden = !racing || !car;
  if (racing) {
    const rows = order.map((c) => ({ id: c.id, name: c.id === me ? "You" : c.name, colour: c.colour, away: players.some((p) => p.id === c.id && !p.connected) }));
    if (listed !== (listed = JSON.stringify(rows))) el("standings").replaceChildren(...rows.map((r, i) => {
      const row = make("li", (r.id === me ? "me" : "") + (r.away ? " away" : ""), make("i"), make("span", "", r.name + (r.away ? " (away)" : "")));
      row.dataset.place = i + 1;
      row.style.setProperty("--chip", COLOURS[r.colour % COLOURS.length]);
      return row;
    }));
    const lead = car || order[0], time = lead?.ms ?? view.time * 1000 / 60;
    write("lap", `Lap ${Math.min(LAPS, (lead?.laps ?? 0) + 1)}/${LAPS}  ${clock(time).slice(0, -1)}`);
    if (car) write("place", PLACES[order.indexOf(car)]);
  }
  const item = car?.item ?? null, waited = item ? performance.now() - heldSince : 0;
  if (heldItem !== item) {
    heldItem = item;
    el("symbol").innerHTML = item ? `<svg viewBox="0 0 40 40" aria-hidden="true">${ITEMS[item].art}</svg>` : "";
    write("does", item ? ITEMS[item].does : "");
    el("item").classList.toggle("full", !!item);
    el("item").setAttribute("aria-label", item ? `Use ${ITEMS[item].name}: ${ITEMS[item].does}` : "No topping yet");
  }
  el("item").classList.toggle("waiting-long", waited > 5000); // It never goes off by itself, so remind them

  // Which way the car faces, unless it is standing still
  backwards = car && driving(car) && phase === "race" && !car.spin && car.vx * at.dx + car.vy * at.dy < -60 ? backwards + dt : 0;
  if (phase === "race" && !shownGo) shownGo = view.time < 60 ? 1 : 9;
  if (phase !== "race") shownGo = 0; else if (shownGo < 2) shownGo += dt;
  const big = phase === "count" ? String(Math.max(1, Math.min(3, Math.ceil(view.clock / 1000)))) : shownGo && shownGo < 2 ? "Go!" : "";
  const small = big || phase !== "race" ? "" : car && car.ms !== null ? `You finished ${PLACES[order.indexOf(car)]}!` : backwards > .7 ? "Wrong way" : told && performance.now() - toldAt < 1700 ? told : view.clock ? `${Math.ceil(view.clock / 1000)} seconds left` : "";
  el("message").className = big ? "" : "small";
  write("message", big || small);

  // Names above the cars, and lines when you are fast
  const ratio = Math.min(devicePixelRatio, 2), w = innerWidth, h = innerHeight;
  if (hud.width !== Math.round(w * ratio) || hud.height !== Math.round(h * ratio)) { hud.width = Math.round(w * ratio); hud.height = Math.round(h * ratio); }
  pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.clearRect(0, 0, w, h);
  if (world) {
    pen.textAlign = "center"; pen.lineJoin = "round"; pen.strokeStyle = "#1d2430"; pen.fillStyle = "#fff";
    for (const c of order) {
      const [x, y, deep] = engine.spot(c.at[0], c.at[1], c.at[3] + 50);
      if (c.id === me || deep < 75 || deep > 900 || phase === "results") continue;
      const size = Math.max(11, Math.min(19, 2600 / deep)); pen.globalAlpha = Math.min(1, (900 - deep) / 200);
      pen.font = `700 ${size}px ${getComputedStyle(document.body).fontFamily}`; pen.lineWidth = size / 4;
      pen.strokeText(c.name, x * w, y * h); pen.fillText(c.name, x * w, y * h);
    }
    pen.globalAlpha = 1;
    if (car?.b && !calm && phase === "race") {
      pen.strokeStyle = "rgb(255 255 255 / .5)"; pen.lineWidth = 2.5; pen.beginPath();
      for (let i = 0; i < 26; i++) { const a = Math.random() * 6.3, r = Math.hypot(w, h) / 2 * (.62 + Math.random() * .2), s = r * (1.12 + Math.random() * .2); pen.moveTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); pen.lineTo(w / 2 + Math.cos(a) * s, h / 2 + Math.sin(a) * s); }
      pen.stroke();
    }
  }
  chart(order, ratio);
}

let roadFor = -1, road = null;
function chart(order, ratio) { // The small map
  const wide = Math.round(map.clientWidth * ratio);
  if (!wide) return;
  if (map.width !== wide) { map.width = wide; map.height = Math.round(wide * TABLE.h / TABLE.w); }
  if (roadFor !== view.track) { roadFor = view.track; road = new Path2D(); TRACKS[view.track].points.forEach((p, i) => (i ? road.lineTo(p.x, p.y) : road.moveTo(p.x, p.y))); road.closePath(); }
  const size = wide / TABLE.w, dot = (x, y, r, fill) => { mapPen.fillStyle = fill; mapPen.beginPath(); mapPen.arc(x, y, r, 0, 7); mapPen.fill(); };
  mapPen.setTransform(1, 0, 0, 1, 0, 0); mapPen.clearRect(0, 0, map.width, map.height); mapPen.setTransform(size, 0, 0, size, 0, 0);
  mapPen.lineJoin = "round"; for (const [fill, wide] of [["#f1ead9", 230], ["#25332c", 130]]) { mapPen.strokeStyle = fill; mapPen.lineWidth = wide; mapPen.stroke(road); }
  for (const c of [...order].reverse().sort((a, b) => (a.id === me) - (b.id === me))) { const own = c.id === me; dot(c.at[0], c.at[1], own ? 215 : 160, "#1d2430"); dot(c.at[0], c.at[1], own ? 160 : 115, COLOURS[c.colour % COLOURS.length]); }
}

// --- The panel before and after a race ---
const trackButtons = TRACKS.map((track, index) => {
  const button = make("button"), svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${TABLE.w} ${TABLE.h}`);
  svg.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 3; i++) { // Crust, cheese and sauce
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", "M" + track.points.map((p) => `${Math.round(p.x)} ${Math.round(p.y)}`).join("L") + "Z");
    svg.append(path);
  }
  button.type = "button";
  button.append(svg, track.name);
  button.onclick = () => { Room.move({ type: "track", track: index }); button.blur(); };
  el("tracks").append(button);
  return button;
});
el("start").onclick = () => { Room.move({ type: view.phase === "race" || view.phase === "count" ? "join" : "start" }); el("start").blur(); };

let gridded = "";
function render(m) {
  news(m);
  const { phase, results, records, track, people } = view, waiting = phase === "lobby" || phase === "results", late = !waiting && !!me && !mine(), place = results?.findIndex((r) => r.id === me) ?? -1;
  el("panel").hidden = !(waiting || late) || m.status === "ended";
  if (el("panel").hidden) return;
  write("title", late ? "A race is on" : place === 0 ? "You won!" : place > 0 ? `You came ${PLACES[place]}` : results ? `${results[0].name} won!` : "Pizza Prix");
  const record = records[track], alone = Object.keys(people).length < 2, lap = Math.min(LAPS, 1 + Math.max(0, ...Object.values(cars).map((c) => c.laps)));
  write("hint", !world ? "This browser cannot show 3D pictures (WebGL 2). Try another browser." : late ? `Lap ${lap} of ${LAPS}. Join at the back now, or wait here for the next race.`
    : record ? `Best lap in this room: ${clock(record.ms)} by ${record.name}`
    : results || alone ? "" : "Start when everyone is here.");
  el("share").hidden = late;
  write("code", m.room.private ? "Only for the author’s team" : `or code ${m.room.code}`);
  write("start", late ? "Join this race" : results ? "Race again" : "Start race");
  el("start").disabled = !Room.live || !world;
  el("tracks").hidden = late;
  el("grid").hidden = phase !== "lobby";
  el("how").hidden = !!results;

  // Who will race. Bots take the places that are left.
  const seats = Object.keys(people).map((id) => ({ name: people[id].name + (id === me ? " (you)" : ""), colour: people[id].colour, away: players.some((p) => p.id === id && !p.connected) }));
  while (seats.length < GRID) seats.push({ name: "Bot" });
  if (gridded !== (gridded = JSON.stringify(seats))) el("grid").replaceChildren(...seats.map((s) => {
    const row = make("li", s.colour === undefined ? "bot" : s.away ? "away" : "", make("i"), make("span", "", s.name + (s.away ? " (away)" : "")));
    if (s.colour !== undefined) row.style.setProperty("--chip", COLOURS[s.colour % COLOURS.length]);
    return row;
  }));
  trackButtons.forEach((button, i) => { button.setAttribute("aria-pressed", String(i === track)); button.disabled = !Room.live; });
  const text = JSON.stringify(results);
  if (el("results").dataset.shown === text) return;
  el("results").dataset.shown = text;
  el("results").replaceChildren(...(results ?? []).map((r, i) => {
    const row = make("li", r.id === me ? "me" : "", PLACES[i], make("i"), make("span", "", r.id === me ? "You" : r.name), r.ms === null ? "Not finished" : clock(r.ms));
    row.style.setProperty("--chip", COLOURS[r.colour % COLOURS.length]);
    return row;
  }));
}

// Inviting, next to the names. If the browser does not allow copying, show the link instead.
let copyTimer = 0;
el("copy").onclick = () => { Room.send({ type: "copy", what: "link" }); el("copy").blur(); };
addEventListener("message", (e) => {
  if (e.source !== parent || e.data?.type !== "copied" || el("share").hidden) return;
  if (!e.data.ok) {
    if (document.querySelector(".invite").hidden) document.querySelector(".open-invite").click();
    document.querySelector(".invite input").select();
    return;
  }
  write("copy", "Link copied");
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => write("copy", "Copy invite link"), 2500);
});

// --- Controls ---
const useItem = () => { if (mine()?.item && view.phase === "race") Room.move({ type: "use" }); };
const swapView = () => { inside = !inside; cam.set = false; el("view").setAttribute("aria-pressed", String(!inside)); };
const swapSound = () => { const on = Sound.toggle(); el("sound").textContent = on ? "Sound on" : "Sound off"; };
el("sound").textContent = Sound.on ? "Sound on" : "Sound off";
el("view").onclick = () => { swapView(); el("view").blur(); };
el("sound").onclick = () => { swapSound(); el("sound").blur(); };
const KEYS = { ArrowUp: { go: 1 }, KeyW: { go: 1 }, ArrowDown: { go: -1 }, KeyS: { go: -1 }, ArrowLeft: { turn: -1 }, KeyA: { turn: -1 }, ArrowRight: { turn: 1 }, KeyD: { turn: 1 }, Space: { drift: 1 }, ShiftLeft: { drift: 1 }, ShiftRight: { drift: 1 } };
const TAPS = { KeyE: useItem, Enter: useItem, KeyC: swapView, KeyM: swapSound };
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === "INPUT") return;
  // Outside a race, Space and Enter press buttons as usual.
  if ((e.code === "Space" || e.code === "Enter") && (e.target.tagName === "BUTTON" || !document.body.classList.contains("racing"))) return;
  if (TAPS[e.code]) { if (!e.repeat) TAPS[e.code](); return; }
  if (!KEYS[e.code]) return;
  e.preventDefault();
  pressed.set(e.code, KEYS[e.code]);
});
addEventListener("keyup", (e) => pressed.delete(e.code));
addEventListener("blur", () => pressed.clear());
document.addEventListener("visibilitychange", () => pressed.clear());

// A thumb can slide from one button to the next.
const pedals = el("pedals"), buttons = [...pedals.querySelectorAll("button")];
function hold(e) {
  const under = document.elementFromPoint(e.clientX, e.clientY)?.closest?.("#pedals button");
  if (under) pressed.set(e.pointerId, { go: Number(under.dataset.go ?? 0), turn: Number(under.dataset.turn ?? 0), drift: Number(under.dataset.drift ?? 0), under });
  else pressed.delete(e.pointerId);
  show();
}
const show = () => { const held = new Set([...pressed.values()].map((c) => c.under)); for (const b of buttons) b.classList.toggle("held", held.has(b)); };
const letGo = (e) => { pressed.delete(e.pointerId); show(); };
pedals.addEventListener("pointerdown", (e) => { if (!e.target.closest("button")) return; e.preventDefault(); pedals.setPointerCapture(e.pointerId); hold(e); });
pedals.addEventListener("pointermove", (e) => { if (pressed.has(e.pointerId)) hold(e); });
pedals.addEventListener("pointerup", letGo);
pedals.addEventListener("pointercancel", letGo);
el("item").addEventListener("pointerdown", (e) => { e.preventDefault(); useItem(); });
el("item").addEventListener("click", (e) => { if (!e.detail) useItem(); }); // From a keyboard or a screen reader
addEventListener("contextmenu", (e) => { if (e.target.closest?.("#pedals, #item, canvas")) e.preventDefault(); });
stage.addEventListener("webglcontextlost", () => location.reload()); // The seat in the room is kept

requestAnimationFrame(frame);
Room.start({ min: 1, render, colour: (id, m) => COLOURS[m.view.people[id]?.colour % COLOURS.length] });
