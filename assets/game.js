"use strict";
// Your car must answer at once, but the server decides where everyone is. So this screen drives ahead: it moves all the
// cars with the same code as the server, and when the server's news arrives, it starts from that and drives the last
// moments again. Small differences are blended away.
const stage = el("stage"), pen = stage.getContext("2d"), map = el("map"), mapPen = map.getContext("2d");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, touch = matchMedia("(pointer: coarse)");
const PLACES = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th"];
const clock = (ms) => `${Math.floor(ms / 60_000)}:${(ms / 1000 % 60).toFixed(2).padStart(5, "0")}`;

let view = null, me = null, players = [];
let cars = {};        // Where the cars are on this screen, by ID
let steps = 0;        // Steps driven on this screen. Three make a tick, as on the server
let spare = 0, last = 0, shownGo = 0;
let sent = { n: -100, go: 0, turn: 0 };
const pressed = new Map(), wheel = []; // What is held down, and what the controls were in each recent tick
const camera = { x: RUG.w / 2, y: RUG.h / 2, set: false };
let marks = [], fluff = [], backwards = 0;

const mine = () => view && me && cars[me];
const driving = (car) => view.phase === "race" && car.ms === null;

// --- Driving ahead ---
function sample(n) {
  const held = [...pressed.values()], sum = (key) => Math.sign(held.reduce((total, c) => total + (c[key] || 0), 0));
  const now = { n, go: sum("go"), turn: sum("turn") };
  wheel[n % 64] = now;
  if (now.go === sent.go && now.turn === sent.turn && n - sent.n < 10) return;
  sent = now;
  Room.send({ type: "move", id: n, msg: { type: "drive", ...now } });
}

function advance() {
  const track = TRACKS[view.track], n = Math.floor(steps / STEPS), all = Object.values(cars);
  for (const id in cars) {
    const car = cars[id], hands = id === me && driving(car) && wheel[n % 64]?.n === n ? wheel[n % 64] : car;
    car.was = [car.x, car.y, car.a];
    if (view.phase === "count") step(car, 0, 0, track);
    else step(car, hands.go, hands.turn, track);
  }
  bump(all);
  steps += 1;
}

const turnTo = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

function news(m) {
  const before = cars, fresh = !view || view.round !== m.view.round;
  if (fresh || me !== m.me) { marks = []; fluff = []; camera.set = false; }
  view = m.view; me = m.me; players = m.players;
  cars = {};
  for (const id in view.cars) cars[id] = { ...view.cars[id], id };

  if (me && view.n !== null) {
    const n = Math.floor(steps / STEPS);
    // The server is ahead of this screen, or far behind it, such as after switching tabs. Set the clock again.
    if (view.n > n || n - view.n > 30) { steps = (view.n + 3) * STEPS; wheel.length = 0; sent.n = -100; }
    const until = steps;
    for (steps = (view.n + 1) * STEPS; steps < until;) advance();
    steps = until;
  }
  for (const id in cars) {
    const car = cars[id], old = before[id];
    car.err = [0, 0, 0];
    if (!old || fresh) continue;
    const err = [old.x + old.err[0] - car.x, old.y + old.err[1] - car.y, turnTo(old.a + old.err[2] - car.a)];
    if (Math.hypot(err[0], err[1]) < 250) car.err = err;
  }
}

// --- Drawing ---
function effects(dt) {
  const keep = calm ? 0 : 1;
  for (const id in cars) {
    const car = cars[id], [x, y, a] = car.at, slide = Math.abs(car.vy * Math.cos(a) - car.vx * Math.sin(a)), speed = Math.hypot(car.vx, car.vy);
    const p = TRACKS[view.track].points[car.k], off = Math.abs((y - p.y) * p.dx - (x - p.x) * p.dy) > HALF;
    const back = [x - Math.cos(a) * 14, y - Math.sin(a) * 14];
    const from = before.get(id);
    if (!off && slide > 75 && from && Math.hypot(from[0] - back[0], from[1] - back[1]) < 60) marks.push([...from, ...back, Math.sin(a) * 11, Math.cos(a) * 11]);
    before.set(id, back);
    if (keep && ((off && speed > 60) || car.b) && Math.random() < dt * 30)
      fluff.push({ x: back[0], y: back[1], vx: (Math.random() - .5) * 70, vy: (Math.random() - .5) * 70, age: 0, fill: car.b ? "#ffd977" : "#8fe0a9" });
  }
  if (marks.length > 500) marks.splice(0, marks.length - 500);
  for (const f of fluff) { f.age += dt; f.x += f.vx * dt; f.y += f.vy * dt; }
  fluff = fluff.filter((f) => f.age < .6);
}
const before = new Map();

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.25, (now - last) / 1000);
  last = now;
  if (!view) return;
  if (Room.latest.status === "live") {
    spare += dt * 60;
    while (spare >= 1) {
      if (mine() && steps % STEPS === 0) sample(steps / STEPS);
      advance();
      spare -= 1;
    }
  }
  const fade = Math.exp(-dt * 9);
  for (const id in cars) {
    const car = cars[id], [x, y, a] = car.was ?? [car.x, car.y, car.a];
    car.err = car.err.map((e) => e * fade);
    car.at = [x + (car.x - x) * spare + car.err[0], y + (car.y - y) * spare + car.err[1], a + turnTo(car.a - a) * spare + car.err[2]];
  }
  effects(dt);

  const ratio = Math.min(devicePixelRatio, 2), w = innerWidth, h = innerHeight;
  if (stage.width !== Math.round(w * ratio) || stage.height !== Math.round(h * ratio)) { stage.width = Math.round(w * ratio); stage.height = Math.round(h * ratio); }
  const order = ranked(), follow = mine() || order[0];
  // The lobby shows the whole rug behind the panel. A race follows a car.
  const zoom = follow ? Math.sqrt(w * h) / 950 : Math.max(w / RUG.w, h / RUG.h);
  if (!follow) Object.assign(camera, { x: RUG.w / 2, y: RUG.h / 2, set: false });
  if (follow) {
    // Keep the car in view below the panel, when there is room.
    const panel = el("panel").hidden ? 0 : el("panel").getBoundingClientRect().bottom, floor = h - (touch.matches && h > w ? 150 : 0), low = panel && floor - panel > 60 ? (panel + floor) / 2 - h / 2 : 0;
    const lead = calm ? 0 : .3, tx = follow.at[0] + follow.vx * lead, ty = follow.at[1] + follow.vy * lead - low / zoom + (h > w && !low ? 60 : 0), part = camera.set ? 1 - Math.exp(-dt * 5) : 1;
    camera.x += (tx - camera.x) * part; camera.y += (ty - camera.y) * part; camera.set = true;
  }
  const see = { x: camera.x - w / 2 / zoom, y: camera.y - h / 2 / zoom, w: w / zoom, h: h / zoom };
  pen.setTransform(ratio * zoom, 0, 0, ratio * zoom, -see.x * ratio * zoom, -see.y * ratio * zoom);
  Rug.floor(pen, view.track, see);
  pen.strokeStyle = "rgb(29 36 48 / .3)"; pen.lineWidth = 6; pen.lineCap = "round"; pen.beginPath();
  for (const [x, y, x2, y2, sx, sy] of marks) for (const s of [-1, 1]) { pen.moveTo(x - sx * s, y + sy * s); pen.lineTo(x2 - sx * s, y2 + sy * s); }
  pen.stroke();
  for (const f of fluff) { pen.globalAlpha = 1 - f.age / .6; Rug.circle(pen, f.x, f.y, 5 + f.age * 16, f.fill); }
  pen.globalAlpha = 1;
  for (const car of [...order].reverse()) Rug.car(pen, { ...car, x: car.at[0], y: car.at[1], a: car.at[2] });
  pen.textAlign = "center"; pen.lineJoin = "round"; pen.font = `700 ${Math.max(13 / zoom, 15)}px ${getComputedStyle(document.body).fontFamily}`;
  for (const car of order) {
    if (car.id === me) continue;
    pen.strokeStyle = "#1d2430"; pen.lineWidth = 5; pen.fillStyle = "#fff";
    pen.strokeText(car.name, car.at[0], car.at[1] - 32); pen.fillText(car.name, car.at[0], car.at[1] - 32);
  }

  const wide = Math.round(map.clientWidth * ratio);
  if (map.width !== wide) { map.width = wide; map.height = Math.round(wide * RUG.h / RUG.w); }
  Rug.map(mapPen, view.track, order.map((c) => ({ id: c.id, x: c.at[0], y: c.at[1], colour: c.colour })), me, map.width, map.height);
  overlay(order, dt);
}

const far = (car) => { const p = TRACKS[view.track].points[car.k]; return car.p + ((car.x - p.x) * p.dx + (car.y - p.y) * p.dy) / SPACING; };
const ranked = () => Object.values(cars).sort((a, b) => (a.ms ?? Infinity) - (b.ms ?? Infinity) || far(b) - far(a) || 0);

// --- Words above the rug ---
const write = (id, text) => { if (el(id).textContent !== text) el(id).textContent = text; };
let listed = "";
function overlay(order, dt) {
  const { phase } = view, car = mine(), racing = phase === "race" || phase === "count";
  document.body.classList.toggle("racing", racing);
  document.body.classList.toggle("lobby", phase === "lobby");
  document.body.classList.toggle("waiting", !racing); // The panel has its own invite button
  document.body.classList.toggle("driving", racing && !!car);
  el("standings").hidden = !racing;
  el("lap").hidden = !racing;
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
  }

  // Which way the car faces, unless it is standing still
  const at = car && TRACKS[view.track].points[car.k];
  backwards = car && driving(car) && phase === "race" && car.vx * at.dx + car.vy * at.dy < -60 ? backwards + dt : 0;
  if (phase === "race" && !shownGo) shownGo = view.time < 60 ? 1 : 9;
  if (phase !== "race") shownGo = 0; else if (shownGo < 2) shownGo += dt;
  const big = phase === "count" ? String(Math.max(1, Math.min(3, Math.ceil(view.clock / 1000)))) : shownGo && shownGo < 2 ? "Go!" : "";
  const small = big || phase !== "race" ? "" : car && car.ms !== null ? `You finished ${PLACES[order.indexOf(car)]}!` : backwards > .7 ? "Wrong way" : view.clock ? `${Math.ceil(view.clock / 1000)} seconds left` : "";
  el("message").className = big ? "" : "small";
  write("message", big || small);
}

const trackButtons = TRACKS.map((track, index) => {
  const button = make("button"), svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS(svg.namespaceURI, "path");
  svg.setAttribute("viewBox", `0 0 ${RUG.w} ${RUG.h}`);
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", "M" + track.points.map((p) => `${Math.round(p.x)} ${Math.round(p.y)}`).join("L") + "Z");
  svg.append(path);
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
  write("title", late ? "A race is on" : place === 0 ? "You won!" : place > 0 ? `You came ${PLACES[place]}` : results ? `${results[0].name} won!` : "Rug Rally");
  const record = records[track], alone = Object.keys(people).length < 2, lap = Math.min(LAPS, 1 + Math.max(0, ...Object.values(cars).map((c) => c.laps)));
  write("hint", late ? `Lap ${lap} of ${LAPS}. Join at the back now, or wait here for the next race.`
    : record ? `Best lap in this room: ${clock(record.ms)} by ${record.name}`
    : results || alone ? "" : "Start when everyone is here.");
  el("share").hidden = late;
  write("code", m.room.private ? "Only for the author’s team" : `or code ${m.room.code}`);
  write("start", late ? "Join this race" : results ? "Race again" : "Start race");
  el("start").disabled = !Room.live;
  el("tracks").hidden = late;
  el("grid").hidden = phase !== "lobby";
  el("keys").hidden = !!results;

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
const KEYS = { ArrowUp: { go: 1 }, KeyW: { go: 1 }, ArrowDown: { go: -1 }, KeyS: { go: -1 }, ArrowLeft: { turn: -1 }, KeyA: { turn: -1 }, ArrowRight: { turn: 1 }, KeyD: { turn: 1 } };
addEventListener("keydown", (e) => {
  if (!KEYS[e.code] || e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === "INPUT") return;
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
  if (under) pressed.set(e.pointerId, { go: Number(under.dataset.go ?? 0), turn: Number(under.dataset.turn ?? 0), under });
  else pressed.delete(e.pointerId);
  show();
}
const show = () => { const held = new Set([...pressed.values()].map((c) => c.under)); for (const b of buttons) b.classList.toggle("held", held.has(b)); };
const letGo = (e) => { pressed.delete(e.pointerId); show(); };
pedals.addEventListener("pointerdown", (e) => { e.preventDefault(); pedals.setPointerCapture(e.pointerId); hold(e); });
pedals.addEventListener("pointermove", (e) => { if (pressed.has(e.pointerId) || e.buttons) hold(e); });
pedals.addEventListener("pointerup", letGo);
pedals.addEventListener("pointercancel", letGo);
addEventListener("contextmenu", (e) => { if (e.target.closest?.("#pedals")) e.preventDefault(); });

requestAnimationFrame(frame);
Room.start({ min: 1, render, colour: (id, m) => COLOURS[m.view.people[id]?.colour % COLOURS.length] });
