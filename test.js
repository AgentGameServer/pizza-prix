// Run with `node test.js`. Drives whole races with the real rules, without a server.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const shared = (file) => /\/\/ --- shared: start ---.*\/\/ --- shared: end ---/s.exec(readFileSync(new URL(file, import.meta.url), "utf8"))[0];
assert.equal(shared("server.js"), shared("assets/drive.js"), "The driving code in server.js and assets/drive.js has to be the same");

const { default: game } = await import("data:text/javascript," + encodeURIComponent(readFileSync(new URL("server.js", import.meta.url), "utf8")));
const { TRACKS, WALL, CAR, step } = new Function(shared("server.js") + "\nreturn { TRACKS, WALL, CAR, step };")();
let seed = 5;
const ctx = { reject(reason) { throw new Error(reason); }, random: () => (seed = seed * 16807 % 2147483647) / 2147483647 };
const player = { id: "a", name: "Ann" };
const lane = (car, points, ahead = 7) => { const at = points[(car.k + ahead) % points.length]; return Math.sin(Math.atan2(at.y - car.y, at.x - car.x) - car.a); };

TRACKS.forEach((track, index) => {
  const { points } = track, count = points.length;
  // Parts of the road that are not next to each other must leave room for both of their edges.
  let gap = Infinity, sharpest = Infinity, steep = 0;
  points.forEach((p, i) => {
    points.forEach((q, j) => { if (Math.min(Math.abs(i - j), count - Math.abs(i - j)) > 18) gap = Math.min(gap, Math.hypot(p.x - q.x, p.y - q.y)); });
    const q = points[(i + 1) % count], bend = Math.abs(p.dx * q.dy - p.dy * q.dx);
    sharpest = Math.min(sharpest, Math.hypot(q.x - p.x, q.y - p.y) / bend);
    steep = Math.max(steep, Math.abs(q.z - p.z) / 40);
  });

  const race = (drifts) => {
    const state = game.setup(ctx), seen = { air: 0, items: new Set(), spins: 0, boosts: 0 };
    game.onJoin(state, player, ctx);
    game.onTick(state, 50, ctx);
    assert.deepEqual([state.phase, state.cars], ["lobby", {}], "Nothing drives in the lobby");
    if (index) game.onMessage(state, player, { type: "track", track: index }, ctx);
    game.onMessage(state, player, { type: "start" }, ctx);
    let ticks = 0, slide = 0;
    for (; state.phase !== "results" && ticks < 7000; ticks++) {
      game.onTick(state, 50, ctx);
      const car = state.cars.a, turn = lane(car, points), hard = Math.abs(lane(car, points, 11)) > .42;
      seen.air = Math.max(seen.air, car.air); seen.spins += car.spin > 55; seen.size = Math.max(seen.size ?? 0, JSON.stringify(game.view(state, player)).length);
      if (car.c > 45) seen.boosts++;
      for (const c of Object.values(state.cars)) if (c.item) seen.items.add(c.item);
      slide = drifts && (hard || (slide && car.c < 60 && Math.abs(turn) > .05)) ? 1 : 0;
      game.onMessage(state, player, { type: "drive", n: ticks, go: 1, turn: turn > .08 ? 1 : turn < -.08 ? -1 : 0, drift: slide }, ctx);
      if (car.item && ticks % 40 === 0) game.onMessage(state, player, { type: "use" }, ctx);
    }
    return { state, seen };
  };
  const { state, seen } = race(false), slid = race(true);
  console.log(track.name.padEnd(14), "points", count, "gap", Math.round(gap), "sharpest", Math.round(sharpest), "steep", steep.toFixed(2), "| in the air for", seen.air, "steps, spins", seen.spins, "items", [...seen.items].join(" "), "| view", seen.size);
  console.log("  ", state.results.map((r) => `${r.name} ${r.ms} (${r.best})`).join(", "));
  console.log("   with drifts:", slid.state.results.find((r) => r.id === "a").ms, "charged ticks", slid.seen.boosts);
  assert.ok(gap > (WALL + CAR) * 2 + 40, track.name + " has parts too close together");
  assert.ok(sharpest > WALL + CAR, track.name + " has a corner that is too sharp");
  assert.ok(seen.air > 20, track.name + " has no real jump");
  assert.equal(state.results.length, 6);
  assert.ok(state.results.find((r) => r.id === "a").ms, "The driver finishes");
  assert.throws(() => game.onMessage(state, player, { type: "drive", n: 1, go: 9, turn: 0, drift: 0 }, ctx), /steering/);

  // Nose first against the edge of the carpet, a car can still steer away with the pedal down.
  for (let k = 0; k < count; k += 5) for (const side of [-1, 1]) {
    const p = points[k], car = { x: p.x - p.dy * side * WALL, y: p.y + p.dx * side * WALL, z: p.z, a: Math.atan2(p.dx * side, -p.dy * side), vx: 0, vy: 0, vz: 0, air: 0, s: 0, b: 0, d: 0, c: 0, k, p: k };
    for (let i = 0; i < 200; i++) { const turn = lane(car, points); step(car, 1, turn > .1 ? 1 : turn < -.1 ? -1 : 0, 0, track); }
    assert.ok(Math.hypot(car.vx, car.vy) > 100, `Stuck on ${track.name} at ${k}, side ${side}`);
  }
});

// Someone who arrives in the middle waits in the lobby, and can join at the back.
const state = game.setup(ctx), late = { id: "b", name: "Bo" };
game.onJoin(state, player, ctx);
assert.throws(() => game.onMessage(state, player, { type: "join" }, ctx), /no race/);
game.onMessage(state, player, { type: "start" }, ctx);
game.onJoin(state, late, ctx);
assert.equal(state.cars.b, undefined);
game.onMessage(state, late, { type: "join" }, ctx);
assert.equal(Object.keys(state.cars).length, 7);
assert.equal(new Set(Object.values(state.cars).map((c) => c.colour)).size, 7);
assert.throws(() => game.onMessage(state, late, { type: "join" }, ctx), /in this race/);

// Items: a marble spins the car in front, a bubble stops it, jam waits for the next car, and a battery is fast.
while (state.phase !== "race") game.onTick(state, 50, ctx);
for (const id in state.cars) if (state.cars[id].bot) delete state.cars[id];
const [a, b] = [state.cars.a, state.cars.b], points = TRACKS[0].points;
const put = (car, k) => Object.assign(car, { x: points[k].x, y: points[k].y, z: points[k].z, a: Math.atan2(points[k].dy, points[k].dx), vx: 0, vy: 0, vz: 0, k, p: k, spin: 0, safe: 0, bubble: 0, b: 0 });
const go = (item, bubble = 0) => { put(a, 20); put(b, 30); a.item = item; b.bubble = bubble; game.onMessage(state, player, { type: "use" }, ctx); let spun = 0; for (let i = 0; i < 25; i++) { game.onTick(state, 50, ctx); spun = Math.max(spun, b.spin); } return spun; };
assert.ok(go("marble") > 40, "A marble spins the next car");
assert.deepEqual([b.by, b.with, state.things.length], ["Ann", "marble", 0]);
assert.equal(go("marble", 400), 0, "A bubble stops it");
assert.equal(b.bubble, 0);
go("jam"); assert.equal(state.things[0].kind, "jam");
Object.assign(b, { x: state.things[0].x, y: state.things[0].y, z: state.things[0].z, k: 19 }); game.onTick(state, 50, ctx);
assert.ok(b.spin > 40 && !state.things.length, "Jam spins whoever drives in");
go("battery"); assert.ok(a.item === null && Math.hypot(a.vx, a.vy) > 150);
game.onMessage(state, player, { type: "use" }, ctx); // Nothing to use, and no error

game.onLeave(state, late, ctx);
assert.equal(state.phase, "race");
game.onLeave(state, player, ctx);
assert.deepEqual([state.phase, state.cars], ["lobby", {}], "Bots do not race alone");
console.log("ok");
