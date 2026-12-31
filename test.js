// Run with `node test.js`. Drives whole races with the real rules, without a server.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const shared = (file) => /\/\/ --- shared: start ---.*\/\/ --- shared: end ---/s.exec(readFileSync(new URL(file, import.meta.url), "utf8"))[0];
assert.equal(shared("server.js"), shared("assets/drive.js"), "The driving code in server.js and assets/drive.js has to be the same");

const { default: game } = await import("data:text/javascript," + encodeURIComponent(readFileSync(new URL("server.js", import.meta.url), "utf8")));
const { TRACKS, WALL, step } = new Function(shared("server.js") + "\nreturn { TRACKS, WALL, step };")();
const ctx = { reject(reason) { throw new Error(reason); } };
const player = { id: "a", name: "Ann" };

TRACKS.forEach((track, index) => {
  const { points } = track, count = points.length;
  // Parts of the road that are not next to each other must leave room for both of their edges.
  let gap = Infinity, sharpest = Infinity;
  points.forEach((p, i) => {
    points.forEach((q, j) => { if (Math.min(Math.abs(i - j), count - Math.abs(i - j)) > 12) gap = Math.min(gap, Math.hypot(p.x - q.x, p.y - q.y)); });
    const q = points[(i + 1) % count], bend = Math.abs(p.dx * q.dy - p.dy * q.dx);
    sharpest = Math.min(sharpest, Math.hypot(q.x - p.x, q.y - p.y) / bend);
  });

  // Up is "go", so every place on the grid has to face up the screen.
  for (let k = -14; k < 4; k++) assert.ok(points[(k + count) % count].dy < (k < -8 ? -.93 : -.98), `${track.name} does not start upwards at ${k}: ${points[(k + count) % count].dy}`);

  const state = game.setup(ctx);
  game.onJoin(state, player, ctx);
  game.onTick(state, 50, ctx);
  assert.deepEqual([state.phase, state.cars], ["lobby", {}], "Nothing drives in the lobby");
  if (index) game.onMessage(state, player, { type: "track", track: index }, ctx);
  game.onMessage(state, player, { type: "start" }, ctx);
  let ticks = 0;
  for (; state.phase !== "results" && ticks < 6000; ticks++) {
    game.onTick(state, 50, ctx);
    const car = state.cars.a, at = points[(car.k + 6) % count], off = Math.atan2(at.y - car.y, at.x - car.x) - car.a, turn = Math.sin(off);
    game.onMessage(state, player, { type: "drive", n: ticks, go: 1, turn: turn > .08 ? 1 : turn < -.08 ? -1 : 0 }, ctx);
  }
  console.log(track.name.padEnd(14), "points", count, "gap", Math.round(gap), "sharpest", Math.round(sharpest), state.results.map((r) => `${r.name} ${r.ms} (${r.best})`).join(", "), "state", JSON.stringify(state).length);
  assert.ok(gap > WALL * 2, track.name + " has parts too close together");
  assert.ok(sharpest > WALL, track.name + " has a corner that is too sharp");
  assert.equal(state.results.length, 4);
  assert.ok(state.results.every((r) => r.bot || r.ms), "Everyone finishes");
  assert.throws(() => game.onMessage(state, player, { type: "drive", n: 1, go: 9, turn: 0 }, ctx), /steering/);
});

// Nose first against the edge of the carpet, a car can still steer away with the pedal down.
for (const track of TRACKS) for (let k = 0; k < track.points.length; k += 5) for (const side of [-1, 1]) {
  const { points } = track, p = points[k], angle = Math.atan2(p.dx * side, -p.dy * side);
  const car = { x: p.x - p.dy * side * WALL, y: p.y + p.dx * side * WALL, a: angle, vx: 0, vy: 0, s: 0, b: 0, k, p: k };
  for (let i = 0; i < 180; i++) {
    const at = points[(car.k + 7) % points.length], turn = Math.sin(Math.atan2(at.y - car.y, at.x - car.x) - car.a);
    step(car, 1, turn > .1 ? 1 : turn < -.1 ? -1 : 0, track);
  }
  assert.ok(Math.hypot(car.vx, car.vy) > 100, `Stuck on ${track.name} at ${k}, side ${side}`);
}

// Someone who arrives in the middle waits in the lobby, and can join at the back.
const state = game.setup(ctx), late = { id: "b", name: "Bo" };
game.onJoin(state, player, ctx);
assert.throws(() => game.onMessage(state, player, { type: "join" }, ctx), /no race/);
game.onMessage(state, player, { type: "start" }, ctx);
game.onJoin(state, late, ctx);
assert.equal(state.cars.b, undefined);
game.onMessage(state, late, { type: "join" }, ctx);
assert.equal(Object.keys(state.cars).length, 5);
assert.equal(new Set(Object.values(state.cars).map((c) => c.colour)).size, 5);
assert.throws(() => game.onMessage(state, late, { type: "join" }, ctx), /in this race/);
game.onLeave(state, late, ctx);
assert.equal(state.phase, "count");
game.onLeave(state, player, ctx);
assert.deepEqual([state.phase, state.cars], ["lobby", {}], "Bots do not race alone");
console.log("ok");
