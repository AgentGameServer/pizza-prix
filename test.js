// Run with `node test.js`. Drives whole races with the real rules, without a server.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const shared = (file) => /\/\/ --- shared: start ---.*\/\/ --- shared: end ---/s.exec(readFileSync(new URL(file, import.meta.url), "utf8"))[0];
assert.equal(shared("server.js"), shared("assets/drive.js"), "The driving code in server.js and assets/drive.js has to be the same");

const { default: game } = await import("data:text/javascript," + encodeURIComponent(readFileSync(new URL("server.js", import.meta.url), "utf8")));
const { TRACKS, WALL } = new Function(shared("server.js") + "\nreturn { TRACKS, WALL };")();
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

  const state = game.setup(ctx);
  game.onJoin(state, player, ctx);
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
console.log("ok");
