// Builds what you see: the pizza parlor, the roads, and the cars. It decides nothing.
"use strict";
const COLOURS = ["#d8261c", "#1f6fc4", "#f2b21b", "#7a3b8f", "#ef7a1a", "#128a7d", "#e8678f", "#f3ead8", "#7b4a2b", "#5d9a2c", "#39414f"];
const RED = "#c8231b", GREEN = "#2d7a37", CREAM = "#fff3dc", GOLD = "#e0a63c", DARK = "#2a1a14", BASIL = "#3c8a35";

const THEMES = [
  { // Lunch in the dining room, on a checked tablecloth
    light: { sun: [-.55, -.42, .62], sunlight: [3.1, 2.35, 1.45], sky: [.62, .6, .68], ground: [.52, .33, .22], haze: "#f0cd9b", far: 12000, fire: [0, 0, 0], firelight: [0, 0, 0] },
    floor: "cloth", floorTint: "#ffffff", road: "sauce", roadTint: "#ffffff", dash: "#fff1c4", verge: "#ffd76b", trim: [RED, "#ffffff", GREEN],
    things: [["plate", 150, 26], ["bottle", 48, 34], ["tomato", 52, 60], ["pepper", 26, 40], ["shaker", 34, 36], ["basil", 46, 40], ["cup", 62, 20], ["garlic", 40, 26], ["mushroom", 40, 30], ["olive", 24, 60]],
    bits: ["pepperoni", "basil", "olive"],
  },
  { // The kitchen counter, covered in flour
    light: { sun: [.45, -.5, .74], sunlight: [2.7, 2.5, 2.1], sky: [.72, .77, .82], ground: [.5, .46, .4], haze: "#e6e2d0", far: 11000, fire: [2400, 4700, 200], firelight: [2.6, 1.1, .35] },
    floor: "marble", floorTint: "#f4efe4", road: "pesto", roadTint: "#ffffff", dash: "#fff6d8", verge: "#ffe9ac", trim: ["#ffffff", GREEN],
    things: [["dough", 74, 40], ["can", 56, 40], ["rollingpin", 130, 16], ["sack", 110, 22], ["mozzarella", 44, 40], ["bell", 56, 36], ["cheese", 105, 18], ["grater", 46, 20], ["tomato", 52, 30], ["garlic", 40, 40]],
    bits: ["basil", "olive", "mushroomslice"],
  },
  { // Inside the wood oven
    light: { sun: [.72, .18, .5], sunlight: [2.7, 1.45, .7], sky: [.5, .33, .3], ground: [.7, .32, .16], haze: "#4a1a0c", far: 5200, fire: [-420, 1600, 260], firelight: [8, 3.6, 1.2] },
    floor: "stone", floorTint: "#ffffff", road: "sauce", roadTint: "#d8b8ac", dash: "#ffd27a", verge: "#ffb84a", trim: ["#ff7a1c", "#3a1a10"],
    things: [["pie", 190, 20], ["log", 120, 34], ["ember", 40, 90], ["chillipile", 60, 26], ["mushroom", 40, 26], ["tomato", 52, 20], ["pan", 130, 10]],
    bits: ["pepperoni", "chillibit", "pepperoni"],
  },
];

/** Always the same "random" numbers, so everyone sees the same room. */
const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const LETTERS = { P: [[[0, 0], [0, 1], [.45, 1], [.62, .88], [.62, .64], [.45, .5], [0, .5]]], I: [[[.3, 0], [.3, 1]]], Z: [[[0, 1], [.62, 1], [0, 0], [.62, 0]]], A: [[[0, 0], [.31, 1], [.62, 0]], [[.13, .38], [.49, .38]]] };
/** Bent glass tubes that glow. Draws along Y, from the middle. `way` is 1 or -1, for the side it is read from. */
function neon(s, word, high, thick, colour, way = 1) {
  const wide = high * .86;
  [...word].forEach((letter, i) => { for (const line of LETTERS[letter]) for (let k = 0; k < line.length - 1; k++) { const p = ([x, z]) => [0, way * ((i - word.length / 2) * wide + x * high), z * high], a = p(line[k]), b = p(line[k + 1]); s.pipe([a, b], thick, colour, MAT.glow, 7, 1).ball(...b, thick, colour, MAT.glow, 1, 7); if (!k) s.ball(...a, thick, colour, MAT.glow, 1, 7); } });
}

const leaf = (s, x, y, z, long, a, up = .25) => { const c = Math.cos(a), n = Math.sin(a); return s.surf((u, v) => { const w = Math.sin(v * Math.PI) ** .7 * long * .33, q = (u - .5) * 2 * w, p = v * long, h = Math.sin(v * Math.PI) * long * up + Math.abs(u - .5) * w * .5; return [x + p * c - q * n, y + p * n + q * c, z + h]; }, 4, 8, (u) => (Math.abs(u - .5) < .15 ? shade(BASIL, 1.25) : BASIL), MAT.gloss, "up"); };
const pepperoni = (s, x, y, z, r) => s.lathe(x, y, z, [[0, r * .16], [r * .7, r * .13], [r * .92, r * .26], [r, r * .16], [r, 0]], (u, v) => (v > .5 ? "#8e1f12" : (Math.floor(u * 14) * 7 % 5 < 1 ? "#d9563a" : "#b5301c")), MAT.gloss, 16);
const ringOlive = (s, x, y, z, r) => s.ring(x, y, z + r * .3, r * .72, r * .34, "z", (u, v) => (v > .3 && v < .7 ? "#6f7d34" : "#2b2530"), MAT.gloss, 14, 8);
const mushroomSlice = (s, x, y, z, r, a) => { s.at(s.o[0] + x, s.o[1] + y, s.o[2] + z, a); s.soft(0, 0, 0, r * .8, r * 2, r * .25, "#f0dfc2", MAT.matte, .5, 12).soft(r * .8, 0, 0, r * 1.1, r * .6, r * .22, "#e6d2b0", MAT.matte, .5, 10); };

/** A whole pizza, lying at Z. */
function pizza(s, x, y, z, r, roll, top = 1) {
  s.lathe(x, y, z, [[0, r * .035], [r * .84, r * .035]], "#ffffff", MAT.cheese, 30);
  s.surf((u, v) => { const a = u * TAU, b = v * TAU, w = r * .92 + Math.cos(b) * r * .085, bump = 1 + Math.sin(a * 13) * .1 + Math.sin(a * 7 + 1) * .1; return [x + Math.cos(a) * w, y + Math.sin(a) * w, z + r * .04 + Math.sin(b) * r * .075 * bump]; }, 44, 8, "#ffffff", MAT.crust);
  for (let i = 0; i < 9 * top; i++) { const a = i * 2.4, d = r * (.12 + .66 * Math.sqrt(i / 9)); pepperoni(s, x + Math.cos(a) * d, y + Math.sin(a) * d, z + r * .035, r * .13); }
  for (let i = 0; i < 5; i++) { const a = roll() * 6, d = r * roll() * .65; leaf(s, x + Math.cos(a) * d, y + Math.sin(a) * d, z + r * .07, r * .2, roll() * 6, .12); }
}
const flame = (s, r, high) => { for (const [k, c] of [[1, "#ff5a12"], [.72, "#ff9a24"], [.42, "#ffe07a"]]) s.surf((u, v) => { const w = r * k * Math.sin(Math.PI * Math.min(1, v * .9 + .12)) ** .8 * (1 - v * .55), a = u * TAU; return [Math.cos(a) * w + Math.sin(v * 5) * r * .12 * v, Math.sin(a) * w, v * high * (.55 + .45 * k)]; }, 9, 8, c, MAT.glow); };

const FOOD = {
  tomato(s, roll) { const r = 38 + roll() * 14; s.surf((u, v) => { const a = u * TAU, b = v * Math.PI, w = Math.sin(b) * r * (1 + Math.cos(a * 5) * .045 * Math.sin(b)); return [Math.cos(a) * w, Math.sin(a) * w, r * .76 - Math.cos(b) * r * .8 * (1 - .22 * Math.max(0, -Math.cos(b)) * Math.exp(-Math.sin(b) * 4))]; }, 24, 14, "#d42a1a", MAT.gloss); for (let i = 0; i < 5; i++) leaf(s, 0, 0, r * 1.32, r * .62, i * TAU / 5, .12); s.pipe([[0, 0, r * 1.3], [2, 0, r * 1.55], [7, 2, r * 1.75]], 3, "#4d7a2a"); },
  basil(s, roll) { for (let i = 0; i < 6; i++) leaf(s, 0, 0, i * 5 - 3, 46 - i * 4, i * 2.1 + roll(), .5); },
  olive(s, roll) { const c = roll() > .4 ? "#3a2c3e" : "#75853a"; s.ball(0, 0, 15, 19, c, MAT.gloss, .86, 16).ball(17, 0, 17, 5, "#c43a22", MAT.gloss, 1, 8); },
  mushroom(s, roll) { const k = 1 + roll() * .4; s.lathe(0, 0, -2, [[15 * k, 0], [12 * k, 12], [11 * k, 34 * k]], "#efe0c6", MAT.matte, 14).lathe(0, 0, 30 * k, [[8, 0], [32 * k, -2], [36 * k, 8], [30 * k, 24], [16 * k, 34], [0, 37]], (u, v) => (v < .2 ? "#c9ab86" : "#e2c8a4"), MAT.matte, 20); },
  garlic(s) { s.surf((u, v) => { const a = u * TAU, b = v * Math.PI, w = Math.sin(b) ** .9 * 31 * (1 + Math.abs(Math.cos(a * 3.5)) * .14) * (v > .6 ? 1 - (v - .6) * .9 : 1); return [Math.cos(a) * w, Math.sin(a) * w, 28 - Math.cos(b) * (v > .5 ? 46 : 28)]; }, 28, 14, (u) => (Math.floor(u * 21) % 3 ? "#f7efe2" : "#e3cfd6"), MAT.gloss); s.pipe([[0, 0, 66], [3, 0, 84], [0, 3, 98]], 4, "#e8dcc2"); },
  bottle(s, roll) { // Olive oil, or a bottle with a candle
    const candle = roll() > .5, c = candle ? "#23502c" : "#8a8a1e"; s.lathe(0, 0, -4, [[34, 0], [36, 6], [36, 92], [34, 108], [20, 132], [12, 146], [11, 186], [14, 188], [14, 196], [10, 197]], c, MAT.gloss, 22).lathe(0, 0, 24, [[36.8, 0], [36.8, 52]], (u) => (u < .5 ? CREAM : shade(CREAM, .94)), MAT.matte, 22);
    s.lathe(0, 0, 38, [[37.3, 0], [37.3, 8]], RED, MAT.matte, 22).lathe(0, 0, 54, [[37.3, 0], [37.3, 5]], GREEN, MAT.matte, 22);
    if (candle) { s.lathe(0, 0, 190, [[10, 0], [9, 60], [0, 62]], "#fff1d2", MAT.gloss, 12); for (let i = 0; i < 6; i++) s.pipe([[11 * Math.cos(i), 11 * Math.sin(i), 196], [16 * Math.cos(i), 16 * Math.sin(i), 184], [15 * Math.cos(i), 15 * Math.sin(i), 160 - i * 7]], 3.4, "#fff1d2", MAT.gloss, 6); const o = s.o.slice(); s.at(o[0], o[1], o[2] + 251, 0); flame(s, 6, 26); s.o = o; } else s.lathe(0, 0, 192, [[9, 0], [10, 20], [0, 21]], "#c99a5c", MAT.matte, 12);
  },
  pepper(s) { s.lathe(0, 0, -3, [[24, 0], [25, 6], [18, 16], [15, 40], [20, 66], [22, 84], [13, 92], [13, 98], [21, 106], [23, 120], [17, 134], [6, 140], [6, 144], [9, 150], [0, 157]], "#ffffff", MAT.wood, 20).ring(0, 0, 92, 14, 2.4, "z", GOLD, MAT.metal); },
  shaker(s) { s.lathe(0, 0, -3, [[27, 0], [28, 5], [25, 60], [22, 74]], (u, v) => (v > .66 ? "#f3e7c8" : "#f7dfa0"), MAT.gloss, 18).lathe(0, 0, 70, [[25, 0], [26, 4], [25, 20], [17, 30], [0, 33]], "#c9ccd2", MAT.metal, 18); for (let i = 0; i < 6; i++) s.ball(Math.cos(i) * 11, Math.sin(i) * 11, 101, 2, DARK, MAT.matte, .5, 6); s.lathe(0, 0, 18, [[27.8, 0], [26.8, 28]], RED, MAT.matte, 18); },
  cup(s, roll) { s.lathe(0, 0, -3, [[0, 6], [30, 5], [56, 9], [60, 14], [56, 13], [30, 10]], CREAM, MAT.gloss, 26).lathe(0, 0, 6, [[20, 0], [22, 4], [33, 22], [37, 44], [35, 45], [32, 38]], CREAM, MAT.gloss, 22).disc(0, 0, 42, 33.5, "z", "#4a2412", MAT.gloss).ring(0, 0, 42, 25, 4, "z", "#b87a42", MAT.gloss).ring(43, 0, 29, 12, 3.4, "y", CREAM, MAT.gloss, 16); s.lathe(0, 0, 32, [[34.3, 0], [35.8, 4]], roll() > .5 ? RED : GREEN, MAT.gloss, 22); },
  plate(s, roll) { s.lathe(0, 0, -4, [[70, 0], [80, 3], [132, 12], [140, 17], [134, 17], [88, 9], [0, 8]], (u, v) => (v > .3 && v < .62 ? (Math.floor(u * 36) % 2 ? RED : CREAM) : "#fffaf0"), MAT.gloss, 36); pizza(s, 0, 0, 7, 98, roll); },
  pie(s, roll) { pizza(s, 0, 0, 2, 180, roll); },
  dough(s, roll) { const r = 50 + roll() * 22; s.ball(0, 0, r * .52, r, "#f3e2c0", MAT.matte, .62, 24); s.lathe(0, 0, -1, [[0, 1.5], [r * 1.35, 1]], "#fffdf6", MAT.matte, 20); },
  mozzarella(s) { s.ball(0, 0, 32, 40, "#fffdf4", MAT.gloss, .84, 22).ball(0, 0, 64, 12, "#fffdf4", MAT.gloss, .8, 12); },
  can(s, roll) { const c = roll() > .4 ? RED : GREEN; s.lathe(0, 0, -3, [[44, 0], [46, 2], [46, 8], [44, 10], [44, 104], [46, 106], [46, 112], [44, 114], [42, 110], [0, 110]], "#d6d8dc", MAT.metal, 26).lathe(0, 0, 14, [[44.8, 0], [44.8, 80]], c, MAT.gloss, 26).lathe(0, 0, 36, [[45.4, 0], [45.4, 36]], CREAM, MAT.gloss, 26); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; s.ball(Math.cos(a) * 43, Math.sin(a) * 43, 54, 12, "#d42a1a", MAT.gloss, .9, 10); } },
  rollingpin(s) { s.pipe([[-120, 0, 24], [120, 0, 24]], (v) => (v < .15 || v > .85 ? 9 + Math.sin(Math.abs(v - .5) * 40) * 2 : 25), "#ffffff", MAT.wood, 18, 30); s.disc(-84, 0, 24, 25, "x", "#8a5a2c").disc(84, 0, 24, 25, "x", "#8a5a2c"); },
  sack(s) { s.soft(0, 0, -4, 150, 110, 180, "#efe1c4", MAT.plaster, .45, 24).soft(0, 0, 160, 130, 40, 44, "#e2d0ac", MAT.plaster, .5, 18); s.soft(0, 0, 60, 153, 80, 60, RED, MAT.matte, .4, 24).soft(0, 0, 72, 155, 60, 36, CREAM, MAT.matte, .4, 24); s.lathe(0, 0, -1, [[0, 2], [125, 1]], "#fffdf6", MAT.matte, 22); },
  bell(s, roll) { const c = ["#d42a1a", "#f0b51e", "#3f8f2f"][Math.floor(roll() * 3)]; s.surf((u, v) => { const a = u * TAU, b = v * Math.PI, w = Math.sin(b) ** .6 * 42 * (1 + Math.cos(a * 4) * .1) * (.82 + v * .22); return [Math.cos(a) * w, Math.sin(a) * w, 46 - Math.cos(b) * 50 - (v > .85 ? (v - .85) * 90 : 0)]; }, 28, 14, c, MAT.gloss); s.pipe([[0, 0, 80], [1, 0, 100], [9, 0, 112]], 6, "#4d7a2a"); },
  cheese(s) { const R = 96, h = 60, cut = .16; s.surf((u, v) => { const a = (cut + u * (1 - cut)) * TAU, line = [[0, h], [R - 6, h], [R, h - 6], [R, 6], [R - 6, 0]], t = Math.min(3.999, v * 4), i = Math.floor(t), r = line[i][0] + (line[i + 1][0] - line[i][0]) * (t - i); return [Math.cos(a) * r, Math.sin(a) * r, line[i][1] + (line[i + 1][1] - line[i][1]) * (t - i)]; }, 30, 4, (u, v) => (v > .3 ? "#d9962e" : "#f6cf6a"), MAT.gloss); for (const k of [cut, 1]) { const a = k * TAU, p = (r, z) => [Math.cos(a) * r, Math.sin(a) * r, z]; s.quad(p(0, 0), p(R - 3, 0), p(R - 3, h), p(0, h), "#ffe293", MAT.matte); } },
  grater(s) { s.box(0, 0, -3, 74, 60, 130, "#cfd3d8", MAT.metal, .66).pipe([[-22, 0, 124], [-20, 0, 152], [20, 0, 152], [22, 0, 124]], 4, RED, MAT.gloss); for (const y of [-1, 1]) for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) s.ball((i - 2) * 11 * (1 - j * .035), y * (29 - j * 1.35), 14 + j * 15, 3.4, "#3a3f47", MAT.matte, .6, 6); },
  log(s, roll) { for (let i = 0; i < 3; i++) { const y = (i - 1) * 44, z = i === 1 ? 62 : 24; s.pipe([[-105, y, z], [0, y + roll() * 14 - 7, z + 3], [105, y, z]], (v) => 23 + Math.sin(v * 21 + i) * 2, (u, v) => (Math.sin(u * 30) + Math.sin(v * 13 + i * 2) > .9 ? "#ff7a1c" : "#2c1b14"), MAT.matte, 14, 16); for (const x of [-105, 105]) s.disc(x, y, z, 22, "x", "#c98a4e").ring(x, y, z, 12, 1.6, "x", "#8a5528"); } const o = s.o.slice(); for (let i = 0; i < 3; i++) { s.at(o[0] + (i - 1) * 50, o[1] + roll() * 30 - 15, o[2] + 60, roll() * 6); flame(s, 26, 90 + roll() * 50); } s.o = o; },
  ember(s, roll) { for (let i = 0; i < 5; i++) { const a = roll() * 6, d = roll() * 26, r = 8 + roll() * 12; s.ball(Math.cos(a) * d, Math.sin(a) * d, r * .6, r, i % 2 ? "#ff5a12" : "#2a1814", i % 2 ? MAT.glow : MAT.matte, .8, 7); } },
  chillipile(s, roll) { for (let i = 0; i < 4; i++) { const o = s.o.slice(); s.at(o[0], o[1], o[2], roll() * 6); chilli(s, 0, (i - 1.5) * 16, 9, 1.5); s.o = o; } },
  pan(s) { s.lathe(0, 0, -3, [[96, 0], [104, 4], [116, 34], [120, 36], [114, 34], [100, 10], [0, 9]], "#b8602c", MAT.metal, 32).pipe([[112, 0, 30], [170, 0, 40], [240, 0, 38]], 8, DARK, MAT.gloss, 8); },
};
const chilli = (s, x, y, z, k = 1) => s.pipe([[x - 16 * k, y, z], [x - 4 * k, y + 2 * k, z + 2 * k], [x + 9 * k, y, z], [x + 20 * k, y - 5 * k, z - 2 * k]], (v) => (Math.sin(Math.min(1, v + .22) * Math.PI) ** .7 * 5.6 + .3) * k, "#d8180f", MAT.gloss, 10, 14).pipe([[x - 15 * k, y, z], [x - 21 * k, y, z + 2 * k], [x - 26 * k, y + 2 * k, z + 6 * k]], 1.9 * k, "#4d8a2a", MAT.gloss, 6);

const World = (view3d) => {
  let loaded = null;

  function build(index) {
    const track = TRACKS[index], look = THEMES[index], { points } = track, count = points.length, s = new Shape(), walls = new Shape(), roll = dice(91 + index * 1000), edge = WALL + CAR;
    /** A place next to the road, `f` points along it. */
    const on = (f, side, up = 0) => { const i = Math.floor(f), t = f - i, p = points[(i + count * 2) % count], q = points[(i + 1 + count * 2) % count], dx = p.dx + (q.dx - p.dx) * t, dy = p.dy + (q.dy - p.dy) * t; return [p.x + (q.x - p.x) * t - dy * side, p.y + (q.y - p.y) * t + dx * side, p.z + (q.z - p.z) * t + up]; };
    const nearest = (x, y) => { let least = Infinity, sum = 0, all = 0; for (const p of points) { const d = (p.x - x) ** 2 + (p.y - y) ** 2 + 1; if (d < least) least = d; const w = 1 / (d * d); sum += w * p.z; all += w; } return [Math.sqrt(least), sum / all]; };

    // --- The road is a long pizza: sauce, melted cheese, and a crust all around ---
    s.surf((u, v) => on(u * count, (v - .5) * 2 * (HALF + 4)), count, 4, look.roadTint, MAT[look.road], "up");
    for (const way of [-1, 1]) {
      const melt = (f) => HALF + Math.sin(f * .9 + way) * 5 + Math.sin(f * 2.3) * 3;
      s.surf((u, v) => { const f = u * count, from = melt(f); return on(f, way * (from + (edge - 4 - from) * v), Math.min(1, v * 9) * 5 - 1.5 + Math.sin(f * 1.7 + v * 9) * .8 * v); }, count * 2, 7, look.verge === "#ffd76b" ? "#ffffff" : index === 1 ? "#fffbe8" : "#ffc58a", MAT.cheese, "up");
      s.surf((u, v) => { const f = u * count, a = v * Math.PI * 1.12 - .12, fat = 1 + Math.sin(f * .7) * .07 + Math.sin(f * 1.9 + way) * .07; return on(f, way * (edge + 9 - Math.cos(a) * 14), Math.sin(a) * 23 * fat - 3); }, count * 2, 9, "#ffffff", MAT.crust, "up");
      s.surf((u, v) => on(u * count, way * (edge + 21 + v * 14), 2 - v * 70), count, 1, "#d9a868", MAT.crust, "up");
      for (let f = 0; f < count; f++) { // Painted stones mark where the sauce ends
        if (Math.floor(f / 2) % 2) continue;
        const c = look.trim[Math.floor(f / 4) % look.trim.length], o = (g, side, up) => on(g, way * (HALF - 11 + side), up);
        s.surf((u, v) => { const a = v * Math.PI; return o(f + u * 1.7, 5.5 - Math.cos(a) * 5.5, Math.sin(a) * 2.6); }, 3, 4, c, index === 2 && f % 8 < 4 ? MAT.glow : MAT.gloss, "up");
      }
    }
    for (let f = 0; f < count; f += 4) s.surf((u, v) => { const w = (v - .5) * 2, r = Math.sqrt(Math.max(0, 1 - ((u - .5) * 2) ** 4)); return on(f + u * 1.7, w * 4.5 * r, 1.1); }, 6, 2, look.dash, index === 2 ? MAT.glow : MAT.matte, "up"); // Mozzarella, in place of a white line
    for (let f = 3; f < count; f += 2 + Math.floor(roll() * 3)) for (const way of [-1, 1]) { // Toppings on the cheese
      const kind = look.bits[Math.floor(roll() * 3)], [x, y, z] = on(f, way * (HALF + 22 + roll() * 32), 3.5);
      s.at(x, y, z, 0);
      if (kind === "pepperoni") pepperoni(s, 0, 0, 0, 13); else if (kind === "basil") leaf(s, 0, 0, 1, 26, roll() * 6, .16); else if (kind === "olive") ringOlive(s, 0, 0, 0, 9); else if (kind === "chillibit") chilli(s, 0, 0, 4, .8); else mushroomSlice(s, 0, 0, 0, 10, roll() * 6);
    }

    // --- Line and gate: two pepper mills with an awning ---
    const line = () => s.at(points[0].x, points[0].y, points[0].z, Math.atan2(points[0].dy, points[0].dx));
    line();
    for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) s.box(r * 13, -HALF + 7.5 + i * 15, .8, 13, 15, .8, (r + i) % 2 ? "#ffffff" : RED, MAT.gloss);
    for (const y of [-1, 1]) s.lathe(16, y * (edge + 34), -10, [[34, 0], [36, 10], [24, 26], [19, 80], [26, 130], [28, 160], [17, 172], [17, 182], [28, 192], [31, 214], [22, 236], [8, 246], [8, 252], [13, 260], [0, 270]], "#ffffff", MAT.wood, 22).ring(16, y * (edge + 34), 167, 19, 4, "z", GOLD, MAT.metal);
    const span = edge + 34, stripes = 22;
    for (let i = 0; i < stripes; i++) { const y0 = -span + i * 2 * span / stripes, w = 2 * span / stripes, c = [RED, "#ffffff", GREEN, "#ffffff"][i % 4]; for (const way of [-1, 1]) s.surf((u, v) => [16 + way * (4 + v * 46), y0 + u * w, 232 - v * 26 - Math.sin(v * Math.PI) * -5], 2, 4, c, MAT.gloss, "up").surf((u, v) => [16 + way * 50, y0 + u * w, 206 - v * (8 + Math.sin(u * Math.PI) * 14)], 6, 2, c, MAT.gloss); }
    s.soft(16, 0, 150, 12, 250, 62, "#241812", MAT.gloss, .3); for (const y of [-90, 90]) s.pipe([[16, y, 210], [16, y, 232]], 2.5, GOLD, MAT.metal, 6, 2);
    for (const way of [-1, 1]) { s.at(points[0].x + (16 + way * 8) * points[0].dx, points[0].y + (16 + way * 8) * points[0].dy, points[0].z + 162, Math.atan2(points[0].dy, points[0].dx)); neon(s, "PIZZA", 38, 2.6, way < 0 ? "#ff5a3c" : "#7dff9a", way < 0 ? 1 : -1); }

    // --- Ramps are wedges of cheese. Hot plates make you fast. Signs stand before sharp bends ---
    s.at(0, 0, 0);
    for (const k of track.ramps) {
      const w = RAMP.half, high = (f) => f / RAMP.long * RAMP.high, top = (f, side) => on(k + f, side, high(f) + 1.2);
      s.surf((u, v) => top(u * RAMP.long, (v - .5) * 2 * w), 6, 4, "#ffcf4a", MAT.gloss, "up");
      for (const side of [-w, w]) { s.surf((u, v) => on(k + u * RAMP.long, side, (high(u * RAMP.long) + 1.2) * v - 3 * (1 - v)), 6, 2, "#f0b030", MAT.gloss); for (const [f, h, r] of [[1.6, 9, 5], [2.2, 20, 8], [2.7, 10, 6], [2.75, 32, 5]]) { const p = on(k + f, side + Math.sign(side) * .8, h); for (let i = 0; i < 10; i++) { const q = (j) => on(k + f + Math.cos(j / 10 * TAU) * r / SPACING, side + Math.sign(side) * .8, h + Math.sin(j / 10 * TAU) * r); s.tri(p, q(i), q(i + 1), "#b87414", MAT.matte); } } }
      s.surf((u, v) => on(k + RAMP.long, (u - .5) * 2 * w, (RAMP.high + 1.2) * v - 3), 4, 2, "#e09f22", MAT.gloss);
      for (const f of [.35, 1.15, 1.95]) for (const way of [-1, 1]) s.quad(top(f + .62, 0), top(f, way * 34), top(f + .28, way * 34), top(f + .9, 0), RED, MAT.gloss);
    }
    for (const spot of s.spots.length ? track.pads : []) {
      const p = points[spot.k], [x, y, z] = on(spot.k, spot.side), rise = (points[(spot.k + 1) % count].z - points[spot.k - 1].z) / 80, up = (q) => [q[0], q[1], q[0] * rise + q[2]];
      s.at(x, y, z, Math.atan2(p.dy, p.dx));
      s.surf((u, v) => up([(u - .5) * 100, (v - .5) * 82, 2.2]), 4, 2, "#2b2523", MAT.metal, "up");
      for (const o of [-31, -3, 25]) for (const w of [-1, 1]) s.quad(...[[o + 15, 0, 3.4], [o - 8, w * 33, 3.4], [o - 20, w * 33, 3.4], [o + 1, 0, 3.4]].map(up), "#ff8a1c", MAT.glow);
    }
    for (let i = 4; i < count - 4; i += 3) {
      const a = points[(i + count - 4) % count], b = points[(i + 4) % count], bend = Math.asin(a.dx * b.dy - a.dy * b.dx), way = Math.sign(bend);
      if (Math.abs(bend) < .62) continue;
      const from = points[(i + count - 6) % count], [x, y, z] = on(i, -way * (edge + 42));
      s.at(x, y, z, Math.atan2(from.dy, from.dx));
      for (const w of [-24, 24]) s.pipe([[4, w, -40], [4, w, 40]], 3, "#8a5528", MAT.matte, 7, 1);
      s.soft(0, 0, 18, 6, 84, 44, "#7a4a24", MAT.gloss, .25).soft(-2.2, 0, 22, 4, 76, 36, "#b51d16", MAT.gloss, .25);
      for (const o of [-20, 6]) for (const h of [-1, 1]) s.quad([-4.9, way * (o + 16), 40], [-4.9, way * o, 40 + h * 13], [-4.9, way * (o - 10), 40 + h * 13], [-4.9, way * (o + 6), 40], "#fff3dc", MAT.glow);
    }

    // --- The table, which rises and falls with the road ---
    const cell = 80, wide = TABLE.w / cell, high = TABLE.h / cell, floor = [];
    for (let i = 0; i <= wide; i++) for (let j = 0; j <= high; j++) {
      const x = i * cell, y = j * cell, [far, z] = nearest(x, y), rim = Math.min(1, Math.min(x, y, TABLE.w - x, TABLE.h - y) / 240), close = far < edge + 100;
      floor.push(z * (close ? 1 : rim) - (close ? 26 : 0));
    }
    const ground = (x, y) => { const a = Math.max(0, Math.min(wide - 1e-6, x / cell)), b = Math.max(0, Math.min(high - 1e-6, y / cell)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, p = (k, l) => floor[k * (high + 1) + l]; return (p(i, j) * (1 - u) + p(i + 1, j) * u) * (1 - v) + (p(i, j + 1) * (1 - u) + p(i + 1, j + 1) * u) * v; };
    s.at(0, 0, 0).surf((u, v) => [u * TABLE.w, v * TABLE.h, ground(u * TABLE.w, v * TABLE.h)], wide, high, look.floorTint, MAT[look.floor], "up");

    // --- Food and tableware ---
    const things = [];
    for (const [kind, size, tries] of look.things) for (let i = 0; i < tries; i++) {
      const x = size + 40 + roll() * (TABLE.w - size * 2 - 80), y = size + 40 + roll() * (TABLE.h - size * 2 - 80), a = roll() * 6.3, [far] = nearest(x, y);
      if (far < edge + size + 46 || things.some((t) => Math.hypot(t[0] - x, t[1] - y) < t[2] + size + 12)) continue;
      things.push([x, y, size]);
      s.at(x, y, ground(x, y), a);
      FOOD[kind](s, roll);
    }
    room(walls, s, index, roll);
    return { meshes: s.split(900).map((part) => view3d.load(part)), room: walls.split(4000).map((part) => view3d.load(part)), light: look.light, fires: index === 2 ? Array.from({ length: 11 }, (_, i) => [-560 + (i % 3) * 130 - i * 6, 850 + i * 150, 30, 2.2 + (i * 7 % 5) * .5]) : index === 1 ? Array.from({ length: 5 }, (_, i) => [2060 + i * 170, 5230, -120, 2.4 + i % 2]) : [] };
  }

  /** The parlor around the table. You are the size of a mouse, so everything is huge. */
  function room(w, s, index, roll) {
    const table = (x, y, r) => { w.lathe(x, y, -1300, [[260, 0], [60, 60], [60, 1100], [r, 1180]], "#4a2c1a", MAT.gloss, 14).lathe(x, y, -120, [[0, 0], [r, 0]], "#ffffff", MAT.cloth, 30).surf((u, v) => { const a = u * TAU, f = r + 6 + v * 60 * (1 + Math.sin(a * 14)); return [x + Math.cos(a) * f, y + Math.sin(a) * f, -120 - v * 330]; }, 70, 3, "#ffffff", MAT.cloth); };
    const chair = (x, y, a) => { w.at(x, y, -1300, a); w.lathe(0, 0, 640, [[0, 40], [270, 40], [290, 20], [270, 0]], "#c7552e", MAT.gloss, 24); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) w.pipe([[i * 180, j * 180, 660], [i * 230, j * 230, 0]], 24, "#5a341c", MAT.gloss, 8, 1); w.pipe([[230, -210, 640], [290, -190, 1300], [310, 0, 1480], [290, 190, 1300], [230, 210, 640]], 26, "#5a341c", MAT.gloss, 9).pipe([[250, -90, 660], [300, -60, 1400]], 15, "#5a341c", MAT.gloss, 7, 2).pipe([[250, 90, 660], [300, 60, 1400]], 15, "#5a341c", MAT.gloss, 7, 2); w.at(0, 0, 0); };
    const wall = (ax, ay, bx, by, low, high, colour, mat) => w.surf((u, v) => [ax + (bx - ax) * u, ay + (by - ay) * u, low + (high - low) * v], 8, 4, colour, mat, "in");
    const skirt = (mat, drop) => { const around = 2 * (TABLE.w + TABLE.h); s.at(0, 0, 0).surf((u, v) => { let d = ((u % 1) + 1) % 1 * around, x, y, nx = 0, ny = 0; if (d < TABLE.w) [x, y, ny] = [d, 0, -1]; else if ((d -= TABLE.w) < TABLE.h) [x, y, nx] = [TABLE.w, d, 1]; else if ((d -= TABLE.h) < TABLE.w) [x, y, ny] = [TABLE.w - d, TABLE.h, 1]; else [x, y, nx] = [0, TABLE.h - (d - TABLE.w), -1]; const f = mat === "cloth" ? v * (46 + Math.sin(u * around / 90) * 34) : v * 8; return [x + nx * f, y + ny * f, -v * drop]; }, 240, 3, "#ffffff", MAT[mat]); };
    const lamp = (x, y, z, c) => { w.at(x, y, z); w.lathe(0, 0, 0, [[250, 0], [240, 14], [150, 110], [60, 170], [40, 230]], c, MAT.gloss, 26).lathe(0, 0, 4, [[238, 0], [145, 100], [0, 130]], "#fff3d0", MAT.gloss, 20).ball(0, 0, 30, 62, "#ffe9b0", MAT.glow, 1, 14).pipe([[0, 0, 225], [0, 0, 1900]], 7, DARK, MAT.matte, 6, 1); w.at(0, 0, 0); };
    const W = TABLE.w, H = TABLE.h;
    if (index === 0) {
      const m = 2700, x0 = -m, y0 = -m, x1 = W + m, y1 = H + m, low = -1300, top = 3300;
      skirt("cloth", 420);
      w.surf((u, v) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, low], 8, 8, "#ffffff", MAT.terracotta, "up");
      wall(x0, y0, x1, y0, low, top, "#ffffff", MAT.brick); wall(x1, y0, x1, y1, low, top, "#ffffff", MAT.plaster); wall(x1, y1, x0, y1, low, top, "#ffffff", MAT.plaster); wall(x0, y1, x0, y0, low, top, "#ffffff", MAT.brick);
      for (const [ax, ay, bx, by] of [[x1, y0, x1, y1], [x1, y1, x0, y1]]) { const nx = ax === bx ? -30 : 0, ny = ay === by ? -30 : 0; wall(ax + nx, ay + ny, bx + nx, by + ny, low, 160, "#9c6a42", MAT.wood); w.box((ax + bx) / 2 + nx, (ay + by) / 2 + ny, 150, Math.abs(bx - ax) + 60, Math.abs(by - ay) + 60, 46, GREEN, MAT.gloss); }
      w.surf((u, v) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, top], 6, 6, "#8c6448", MAT.wood, "up"); for (let x = x0 + 500; x < x1; x += 1150) w.box(x, H / 2, top - 190, 190, y1 - y0, 200, "#7a5238", MAT.wood);
      for (const x of [200, 2400, 4600]) { // Arched windows, with hills outside
        w.at(x, y0 + 26, 0); const arch = (r, extra, c, mat, y) => { const p = (i) => { const a = i / 20 * Math.PI; return [Math.cos(a) * r, y, 1500 + Math.sin(a) * r]; }; for (let i = 0; i < 20; i++) w.tri([0, y, 1500], p(i), p(i + 1), c, mat); w.quad([-r, y, 200 - extra], [r, y, 200 - extra], [r, y, 1500], [-r, y, 1500], c, mat); };
        arch(760, 70, CREAM, MAT.matte, 0); arch(680, 0, "#8fc6e8", MAT.glow, 12);
        for (const [cx, r, c] of [[-300, 500, "#7fa35a"], [330, 620, "#94b266"], [0, 330, "#5f8a48"]]) { for (let i = 0; i < 14; i++) { const p = (k) => { const a = k / 14 * Math.PI; return [Math.max(-680, Math.min(680, cx + Math.cos(a) * r)), 16, 200 + Math.sin(a) * r * .8]; }; w.tri([Math.max(-680, Math.min(680, cx)), 16, 200], p(i), p(i + 1), c, MAT.glow); } }
        for (const k of [-440, -330, 420]) w.surf((u, v) => [k + (u - .5) * 70 * Math.sin(Math.PI * Math.min(1, v + .12)), 19, 500 + v * 420], 4, 8, "#3b5e34", MAT.glow);
        w.box(0, 26, 200, 40, 30, 1960, CREAM, MAT.gloss).box(0, 26, 960, 1360, 30, 40, CREAM, MAT.gloss).box(0, 60, 110, 1700, 190, 60, CREAM, MAT.gloss);
      }
      w.at(x0 + 60, H / 2, 1050, 0).soft(-20, 0, -260, 60, 2500, 1100, "#2b1610", MAT.gloss, .12, 20); w.at(x0 + 130, H / 2, 1050, 0); neon(w, "PIZZA", 560, 26, "#ff4a30", -1); w.pipe([[0, -1130, -120], [0, 0, -190], [0, 1130, -120]], 18, "#6dff8e", MAT.glow, 8, 12); // Neon sign
      w.at(x1 - 60, H / 2, 420).box(0, 0, 0, 50, 2500, 1500, "#6b3f20", MAT.gloss).box(-14, 0, 80, 50, 2340, 1340, "#22302a", MAT.matte); for (let r = 0; r < 6; r++) for (let i = 0; i < 9; i++) if (roll() > .25) w.box(-42, -980 + i * 230 + roll() * 40, 1180 - r * 190, 4, 90 + roll() * 110, r ? 26 : 60, r ? "#e9e2cf" : "#ffcf6a", MAT.matte); // Menu
      for (const [x, y] of [[-1500, 500], [W + 1500, 300], [W + 1450, H - 200], [900, H + 1500], [3600, H + 1500]]) { table(x, y, 640); w.at(0, 0, 0); w.at(x, y, -116); const o = w.o.slice(); pizza(w, 0, -140, 4, 230, roll); w.o = [o[0] + 200, o[1] + 260, o[2], 2.2, 0, 2.2]; FOOD.bottle(w, () => .9); w.at(0, 0, 0); }
      for (const [x, y, a] of [[-1500, 1450, 1.6], [W + 1500, -650, -1.6], [2200, H + 900, 1.57], [1400, -900, -1.57], [3400, -900, -1.57], [-800, 2500, 3.14], [W + 800, 1600, 0]]) chair(x, y, a);
      for (const [x, y] of [[900, 700], [2400, 1700], [3900, 2500], [900, 2700], [3900, 700]]) lamp(x, y, 1250, GREEN);
      w.at(-400, y1 - 220, 700).box(0, 0, 0, 2600, 320, 50, "#7a4a24", MAT.wood).box(0, 0, 750, 2600, 320, 50, "#7a4a24", MAT.wood); for (let i = 0; i < 26; i++) { w.at(-1600 + (i % 13) * 190, y1 - 220, (i < 13 ? 760 : 1510), roll() * 6, 2.5 + roll() * .4); FOOD[i % 4 === 1 ? "can" : "bottle"](w, () => .2); }
    } else if (index === 1) {
      const x0 = -2200, x1 = W + 2200, y0 = -90, y1 = H + 2800, low = -1300, top = 3000;
      skirt("marble", 120);
      for (const [ax, ay, sx, sy] of [[-1100, H / 2, 2200, H], [W + 1100, H / 2, 2200, H]]) w.box(ax, ay, -124, sx, sy, 122, "#ffffff", MAT.marble);
      wall(x0, y0, x1, y0, low, top, "#ffffff", MAT.tile); w.box(W / 2, y0 + 14, 700, x1 - x0, 30, 74, GREEN, MAT.gloss);
      for (const x of [x0, x1]) wall(x, y0, x, y1, low, top, "#ffffff", MAT.plaster); wall(x0, y1, x1, y1, low, top, "#ffffff", MAT.brick);
      w.surf((u, v) => [x0 + (x1 - x0) * u, H + (y1 - H) * v, low], 6, 4, "#ffffff", MAT.terracotta, "up"); w.surf((u, v) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, top], 4, 4, "#fff6e4", MAT.plaster, "up");
      for (const z of [1150, 1900]) { w.box(W / 2, y0 + 190, z, 5600, 360, 60, "#8a5a34", MAT.wood); for (let i = 0; i < 24; i++) { const x = -250 + i * 225; w.at(x, y0 + 200, z + 66, roll() * 6, 2.3 + roll() * .7); FOOD[["can", "bottle", "can", "shaker", "pepper", "can", "bottle", "garlic"][(i + z) % 8]](w, () => (i % 3) / 3); } }
      for (let i = 0; i < 9; i++) { w.at(300 + i * 520, y0 + 300, 860); if (i % 2) w.lathe(0, 0, -190, [[150, 180], [160, 130], [130, 30], [60, 0], [0, 0]], "#c06a34", MAT.metal, 24).pipe([[0, 0, -10], [0, 0, 290]], 10, "#c06a34", MAT.metal, 6, 1); else for (let k = 0; k < 7; k++) { const o = w.o.slice(); w.at(o[0] + (k % 2 ? 34 : -34), o[1], o[2] - k * 62, k, 1.3); FOOD.garlic(w); w.o = o; } }
      // The oven, on the other side of the kitchen
      w.at(2400, y1 - 700, low).soft(0, 0, 0, 3000, 1400, 2700, "#ffffff", MAT.brick, .16, 28); const face = -716, arch = (r, y, c, mat, z = 1000) => { const p = (i) => { const a = i / 18 * Math.PI; return [Math.cos(a) * r, y, z + 260 + Math.sin(a) * r * .85]; }; for (let i = 0; i < 18; i++) w.tri([0, y, z + 260], p(i), p(i + 1), c, mat); w.quad([-r, y, z], [r, y, z], [r, y, z + 260], [-r, y, z + 260], c, mat); };
      arch(860, face, "#e9d3ae", MAT.matte); arch(720, face - 6, "#ff7a1c", MAT.glow); arch(560, face - 12, "#ffb040", MAT.glow); arch(330, face - 18, "#ffe28a", MAT.glow); w.box(0, face - 120, 930, 2100, 300, 80, "#d9c7a8", MAT.marble);
      w.at(-300, y1 - 40, 900, Math.PI / 2); neon(w, "PIZZA", 420, 20, "#ff5a3c", 1); w.at(5100, y1 - 40, 900, Math.PI / 2); neon(w, "PIZZA", 420, 20, "#6dff8e", 1);
      for (const x of [600, 2400, 4200]) lamp(x, 1900, 1500, RED);
      for (let i = 0; i < 16; i++) { const side = i % 2; w.at(side ? W + 350 + roll() * 1500 : -350 - roll() * 1500, 300 + roll() * 2700, 0, roll() * 6, 1.5 + roll()); FOOD[["sack", "dough", "can", "cheese", "bell", "mozzarella"][Math.floor(roll() * 6)]](w, roll); }
    } else {
      const cx = W / 2, cy = H / 2, rx = W / 2 + 1500, ry = H / 2 + 1500;
      skirt("stone", 6);
      w.surf((u, v) => { const a = u * TAU, r = .55 + v * .5; return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r, -8]; }, 40, 4, "#ffffff", MAT.stone, "up");
      w.surf((u, v) => { const a = u * TAU, b = v * Math.PI / 2; return [cx + Math.cos(a) * rx * Math.cos(b) ** .7, cy + Math.sin(a) * ry * Math.cos(b) ** .7, -20 + Math.sin(b) * 1950]; }, 48, 14, (u, v) => blend("#d98a5a", "#4a2c22", v * 1.5), MAT.brick, "in");
      w.at(cx + rx - 330, cy, 0); for (const [r, c, d] of [[900, "#c9a27a", 0], [780, "#ffcf8a", -30], [600, "#fff0c8", -60]]) { const p = (i) => { const a = i / 18 * Math.PI; return [d, Math.cos(a) * r, 160 + Math.sin(a) * r * .8]; }; for (let i = 0; i < 18; i++) w.tri([d, 0, 160], p(i), p(i + 1), c, d ? MAT.glow : MAT.matte); w.quad([d, -r, -8], [d, r, -8], [d, r, 160], [d, -r, 160], c, d ? MAT.glow : MAT.matte); } // The mouth of the oven
      for (let i = 0; i < 16; i++) { s.at(-420 - roll() * 420, 700 + i * 120, roll() * 60, roll() * 6, 1.9 + roll()); FOOD.log(s, roll); }
      for (let i = 0; i < 120; i++) { const a = roll() * TAU, r = 1.02 + roll() * .28; s.at(cx + Math.cos(a) * W / 2 * r * 1.15, cy + Math.sin(a) * H / 2 * r * 1.25, -4, roll() * 6, 1 + roll()); FOOD.ember(s, roll); }
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .3; w.at(cx + Math.cos(a) * (W / 2 + 560), cy + Math.sin(a) * (H / 2 + 560), -6, roll() * 6, 1.9); if (Math.cos(a) > -.7) pizza(w, 0, 0, 2, 180, roll); }
    }
  }

  // --- Cars and things on the road ---
  const make = (paint) => { const s = new Shape(); paint(s); return view3d.load(s); }, P = MAT.paint, W = "#ffffff";

  const chef = (skin, hat) => make((s) => {
    s.lathe(-5, 0, 7, [[6.4, 0], [6.8, 4], [5.6, 9], [2.8, 12.5]], CREAM, MAT.matte, 16); for (const z of [11, 14, 17]) s.ball(.8 - (z - 11) * .17, 2, z, .65, RED, MAT.gloss, 1, 6);
    s.ring(-5, 0, 19.3, 3.3, 1.5, "z", W, P, 14, 8).soft(-1.2, 0, 15.5, 2, 3, 4, W, P, .6, 8); // Neckerchief
    s.ball(-4.5, 0, 25.2, 6, skin, MAT.gloss, 1.02, 18).ball(1.5, 0, 24.3, 1.3, shade(skin, .93), MAT.gloss, 1, 8); for (const y of [-1, 1]) s.ball(.7, y * 2.2, 26.3, .95, "#241812", MAT.gloss, 1.35, 8).ball(-4.5, y * 6, 25, 1.5, skin, MAT.gloss, 1, 8).pipe([[-4, y * 5.5, 17.5], [0, y * 7.5, 14.5], [3.5, y * 5.2, 15.2]], (v) => 2.3 - v * .5, CREAM, MAT.matte, 9, 8);
    s.lathe(-4.7, 0, 29, [[5.8, 0], [5.9, 5], [5.7, 5.5]], "#ffffff", MAT.matte, 18);
    if (hat === 0) s.surf((u, v) => { const a = u * TAU, b = v * Math.PI, w = Math.sin(b) ** .8 * 8.2 * (1 + Math.cos(a * 7) * .07); return [-4.7 + Math.cos(a) * w, Math.sin(a) * w, 38.5 - Math.cos(b) * 5]; }, 28, 10, "#ffffff", MAT.matte);
    else if (hat === 1) s.surf((u, v) => { const a = u * TAU, w = (5.7 + v * 1.8) * (1 + Math.cos(a * 10) * .04); return [-4.7 + Math.cos(a) * w, Math.sin(a) * w, 34 + v * 11]; }, 30, 3, "#ffffff", MAT.matte).lathe(-4.7, 0, 45, [[7.4, 0], [5, 1.4], [0, 1.7]], "#ffffff", MAT.matte, 18);
    else s.surf((u, v) => { const a = u * TAU, b = v * Math.PI, w = Math.sin(b) ** .7 * 9; return [-6.2 + Math.cos(a) * w, Math.sin(a) * w + v * 1.5, 35.5 - Math.cos(b) * 2.8]; }, 20, 8, "#ffffff", MAT.matte);
    s.lathe(-4.7, 0, 29.2, [[6, 0], [6.05, 1.8]], W, P, 18);
  });
  const tyre = (s, sides) => {
    s.surf((u, v) => { const a = u * TAU, b = v * TAU, r = 5 + Math.cos(b) * 1.9 * (Math.cos(b) > 0 ? 1 + (Math.floor(u * 22) % 2 ? 0 : .04) : 1); return [Math.cos(a) * r, Math.sign(Math.sin(b)) * Math.abs(Math.sin(b)) ** .6 * 3.3, Math.sin(a) * r]; }, sides, 10, "#262120", MAT.matte);
    for (const y of [-1, 1]) { s.disc(0, y * 2.7, 0, 3.9, "y", "#ffd668", MAT.gloss, 16).ring(0, y * 2.8, 0, 3.9, .75, "y", "#d08a3c", MAT.gloss, 18, 6); for (let i = 0; i < 4; i++) s.ball(Math.cos(i * TAU / 4) * 2.1, y * 2.7, Math.sin(i * TAU / 4) * 2.1, .85, RED, MAT.gloss, 1, 7); s.ball(0, y * 2.8, 0, .9, "#d9dce0", MAT.metal, 1, 8); } // The hubs are small pizzas
  };
  const boxLid = (s, z, wide) => { const o = wide * .3; s.disc(0, 0, z, o, "z", RED, MAT.gloss, 20).disc(0, 0, z + .15, o * .84, "z", "#ffd668", MAT.gloss, 20); for (let i = 0; i < 5; i++) s.disc(Math.cos(i * 1.257) * o * .48, Math.sin(i * 1.257) * o * .48, z + .3, o * .17, "z", "#b5301c", MAT.gloss, 9); };
  const parts = {
    body: make((s) => {
      s.loft(0, [[-23, 8, 4.2, 6], [-12, 9.5, 3.5, 6], [8, 9.5, 3.5, 6], [21, 5, 4.2, 6]], "#3a3330", MAT.metal);
      s.loft(0, [[4, 8.8, 5, 12.2], [8, 8.6, 5, 13.2], [13, 7.7, 5, 12.8], [18, 6.2, 5.2, 11.3], [22, 4.4, 5.6, 9.6], [24.5, 2, 6.5, 8.4]], W, P, .62, 20); // Nose
      for (const [y, c] of [[-1.5, GREEN], [0, "#ffffff"], [1.5, RED]]) s.surf((u, v) => { const x = 5 + v * 17.5, t = v; return [x, y + (u - .5) * 1.5, 13.15 + Math.sin(Math.min(1, t * 1.9) * Math.PI * .5) * .35 - Math.max(0, t - .28) ** 1.65 * 5.9 - Math.abs(y) * .05]; }, 1, 14, c, MAT.gloss, "up");
      for (const y of [-1, 1]) {
        s.loft(y * 10.8, [[-13, 1.5, 5, 8], [-10, 3, 4.5, 10.2], [2, 3.2, 4.5, 10.6], [7, 2.2, 5, 9], [9, .8, 6, 7.5]], W, P, .7, 14);
        s.surf((u, v) => { const a = (.12 + v * .72) * Math.PI, r = 8.3; return [-14 + Math.cos(a) * r, y * (14.5 + (u - .5) * 7.5 * (.7 + Math.sin(v * Math.PI) * .3)), 6.4 + Math.sin(a) * r]; }, 4, 12, W, P).surf((u, v) => { const a = (.16 + v * .66) * Math.PI, r = 8.1; return [14 + Math.cos(a) * r, y * (14.5 + (u - .5) * 6.5 * (.6 + Math.sin(v * Math.PI) * .4)), 6.4 + Math.sin(a) * r]; }, 4, 12, W, P); // Mudguards
        s.ball(20.3, y * 7.8, 11, 2.3, "#d9dce0", MAT.metal, 1, 14).ball(21.7, y * 7.8, 11, 1.95, "#fff2c4", MAT.glow, 1, 12).pipe([[18, y * 6, 8], [19.5, y * 7.5, 9.7]], .8, "#d9dce0", MAT.metal, 6, 2); // Lights
        s.pipe([[-15, y * 5, 8], [-21, y * 5.5, 7.5], [-26, y * 6, 8.5]], (v) => 1.25 + v * .75, "#d9dce0", MAT.metal, 10, 10).disc(-25.7, y * 6, 8.45, 1.45, "x", "#ff7a1c", MAT.glow, 10).ball(-23.3, y * 10, 9.3, 1.5, "#ff2a16", MAT.glow, 1, 8);
      }
      s.pipe([[21, -13, 6], [25.5, -9, 6], [26.8, 0, 6], [25.5, 9, 6], [21, 13, 6]], 1.35, "#d9dce0", MAT.metal, 9, 18).pipe([[-22, -12, 6], [-25, -7, 6], [-25.5, 0, 6], [-25, 7, 6], [-22, 12, 6]], 1.2, "#d9dce0", MAT.metal, 9, 18); // Bumpers
      s.loft(0, [[-24, 7, 6, 10.5], [-21, 9, 5.5, 12], [-13, 9.2, 5.5, 12], [-10.5, 8.5, 6, 11]], W, P, .5, 16); // Boot, with two pizzas to deliver
      for (const [z, c, a] of [[12, "#f6ead2", 0], [15.2, "#ead8b4", .5]]) s.soft(-17.5, a, z, 14, 14.5, 3.1, c, MAT.matte, .12); s.at(-17.5, .5, 0); boxLid(s, 18.4, 14.5); s.at(0, 0, 0).box(-17.5, 0, 11.9, 1.2, 15.5, 6.7, GREEN, MAT.gloss);
    }),
    seat: make((s) => s.soft(-11, 0, 7, 3.6, 13.5, 14.5, "#6e2a1c", MAT.gloss, .4).soft(-6, 0, 5.5, 9, 12.5, 3, "#6e2a1c", MAT.gloss, .4)),
    drivers: [chef("#f0bd93", 0), chef("#a8683e", 1), chef("#d99a68", 2), chef("#6e4229", 0), chef("#f4cba6", 1)],
    aerial: make((s) => s.pipe([[-23, 9.5, 10], [-24.5, 9.5, 30], [-26, 9.5, 44]], .35, "#d9dce0", MAT.metal, 5, 6).surf((u, v) => [-26 - u * 13, 9.5 + Math.sin(u * 6) * 1.3, 36 + v * 8], 9, 1, (u) => (u < .34 ? GREEN : u < .67 ? "#ffffff" : RED), MAT.matte).ball(-26, 9.5, 44.5, 1.2, "#3a2c3e", MAT.gloss, 1, 8)),
    wheel: make((s) => tyre(s, 44)),
    helm: make((s) => {
      s.ring(0, 0, 0, 4.8, .62, "x", "#8a4f24", MAT.gloss, 32, 9).ball(.4, 0, 0, 1.45, W, P, 1, 14); for (const a of [Math.PI / 2 * 3, Math.PI / 6, Math.PI * 5 / 6]) s.pipe([[.3, 0, 0], [0, Math.cos(a) * 4.6, Math.sin(a) * 4.6]], .4, "#d9dce0", MAT.metal, 6, 1);
      for (const y of [-1, 1]) s.ball(-.3, y * 4.8, .6, 1.8, W, P, 1.15, 14).ball(-1.2, y * 3.7, 1.7, .8, W, P, 1.2, 10); // Oven gloves
    }),
    sleeves: make((s) => { for (const y of [-1, 1]) s.pipe([[1.8, y * 4.9, 14.2], [-3, y * 7, 13.5], [-9, y * 9.5, 15]], (v) => 1.7 + v * .9, CREAM, MAT.matte, 12, 10).ring(1.5, y * 4.95, 14.2, 1.55, .45, "x", W, P, 12, 6); s.soft(6, 0, 9.5, 3, 15, 5, "#4a2a18", MAT.gloss, .4).disc(4.4, 3.7, 12.6, 1.5, "x", "#fff2d0", MAT.glow, 14).disc(4.4, -3.7, 12.6, 1.5, "x", "#fff2d0", MAT.glow, 14); }),
    present: make((s) => { s.soft(0, 0, -4, 36, 36, 7, "#f7ecd6", MAT.gloss, .13); boxLid(s, 3.2, 36); s.at(0, 0, -.4); const z = -4; s.disc(0, 0, z, 11, "z", RED, MAT.gloss, 18).disc(0, 0, z - .15, 9, "z", "#ffd668", MAT.gloss, 18); s.at(0, 0, 0); for (const [x, y, sx, sy] of [[0, 17.8, 36, 1], [0, -17.8, 36, 1], [17.8, 0, 1, 36], [-17.8, 0, 1, 36]]) s.box(x, y, -1.6, sx, sy, 2.2, "#ffb01c", MAT.glow); }),
    meatball: make((s) => s.surf((u, v) => { const a = u * TAU, b = v * Math.PI, r = 12.5 * (1 + Math.sin(a * 5 + v * 9) * .05 + Math.sin(a * 3 - v * 14) * .05); return [Math.sin(b) * Math.cos(a) * r, Math.sin(b) * Math.sin(a) * r, -Math.cos(b) * r]; }, 22, 14, (u, v) => ((Math.floor(u * 22) * 7 + Math.floor(v * 14) * 5) % 11 < 2 ? "#4c8a34" : (Math.floor(u * 22) + Math.floor(v * 14) * 3) % 7 < 2 ? "#c8301c" : "#8a4a26"), MAT.gloss)),
    oil: make((s) => s.surf((u, v) => { const a = u * TAU, r = v * 27 * (1 + Math.sin(a * 3) * .14 + Math.sin(a * 5 + 1) * .1); return [Math.cos(a) * r, Math.sin(a) * r, 1.8 * (1 - v ** 4) + .6]; }, 30, 5, (u, v) => (v < .4 ? "#ffe45c" : "#d8b41c"), MAT.gloss, "up").ball(8, 24, 1.6, 4.5, "#ffe45c", MAT.gloss, .4, 10).ball(-20, -18, 1.6, 5.5, "#e8c62a", MAT.gloss, .4, 10)),
    shield: make((s) => s.ball(0, 0, 0, 32, "#fff8e4", MAT.gloss, .92, 28)),
    glow: make((s) => s.ring(0, 0, 0, 30, 2, "z", "#ffe9a0", MAT.glow, 28, 6)),
    flame: make((s) => flame(s, 60, 190)),
  };

  return {
    parts,
    get(index) {
      if (loaded?.index !== index) { if (loaded) for (const mesh of [...loaded.meshes, ...loaded.room]) view3d.free(mesh); loaded = { index, ...build(index) }; }
      return loaded;
    },
    /** `inside`: the camera sits in this car, so leave the driver out. */
    car(c, inside) {
      const { x, y, z, a, pitch, lean, tint, spin } = c, [f, r, up] = view3d.facing(a, pitch, lean), at = (px, py, pz) => ({ x: x + f[0] * px + r[0] * py + up[0] * pz, y: y + f[1] * px + r[1] * py + up[1] * pz, z: z + f[2] * px + r[2] * py + up[2] * pz, a, pitch, lean, tint });
      view3d.draw(parts.body, at(0, 0, 0));
      if (inside) view3d.draw(parts.sleeves, at(0, 0, 0)); else { view3d.draw(parts.seat, at(0, 0, 0)); view3d.draw(parts.drivers[c.face % parts.drivers.length], at(0, 0, 0)); }
      if (c.bot) view3d.draw(parts.aerial, at(0, 0, 0));
      for (const [px, py] of [[14, 14.5], [14, -14.5], [-14, 14.5], [-14, -14.5]]) view3d.draw(parts.wheel, { ...at(px, py, 6.9), a: a + (px > 0 ? c.s * .45 : 0), pitch: pitch - spin });
      view3d.draw(parts.helm, { ...at(3.5, 0, 15.4), pitch: pitch - .35, lean: lean + c.s * 1.1 });
    },
  };
};
