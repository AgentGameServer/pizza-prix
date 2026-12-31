// Builds what you see: the giant bedroom, the roads, and the toy cars. It decides nothing.
"use strict";
const COLOURS = ["#ff4b3e", "#2f8cff", "#ffce2e", "#a85cff", "#ff8a1f", "#19c9b5", "#ff6fb5", "#f4f4f4", "#7a5230", "#9be22d", "#3d4654"];
const TOYS = ["#f0503c", "#3b8df0", "#ffc931", "#35b56a", "#a566e8", "#ff8f2e"];

const THEMES = [
  { // A sunny morning
    light: { sun: [-.5, -.35, .8], sunlight: "#8f8260", shadow: "#8b94b8", haze: "#cfe6f5", far: 9000 },
    rug: "#3f9f62", rug2: "#38955a", verge: "#5bb979", edge: "#e5503f", road: "#56607a", dash: "#ffe9a8", fence: ["#f0503c", "#fff3d6"], floor: "#d3a26a", wall: "#a9d3ea",
    things: [["books", 90, 40], ["tower", 34, 160], ["ball", 60, 60], ["crayon", 22, 120], ["duck", 60, 30], ["rings", 48, 50], ["robot", 40, 40]],
  },
  { // Warm wood all around
    light: { sun: [.4, -.5, .75], sunlight: "#a5764a", shadow: "#a07c78", haze: "#f3cf9c", far: 6500 },
    rug: "#c98548", rug2: "#c07c41", verge: "#cf9a5c", edge: "#a95d2f", road: "#6b5468", dash: "#ffe3b0", fence: ["#3b8df0", "#fff3d6"], floor: "#b97a44", wall: "#c98a50",
    things: [["sock", 85, 130], ["spool", 44, 100], ["button", 36, 120], ["sock", 60, 100], ["tower", 34, 30]],
  },
  { // Dark, with lights
    light: { sun: [.7, .3, .5], sunlight: "#3d4a8c", shadow: "#5d5a9c", haze: "#1c1838", far: 2500 },
    rug: "#57509c", rug2: "#4f4891", verge: "#7a70c4", edge: "#2d2659", road: "#3c3d5e", dash: "#9ff2ff", fence: ["#ff6fb5", "#6be8ff"], floor: "#3a2f52", wall: "#241f45",
    things: [["bunny", 55, 110], ["ball", 60, 60], ["crayon", 22, 90], ["torch", 70, 24], ["button", 36, 60], ["robot", 40, 40]],
  },
];

/** Always the same "random" numbers, so everyone sees the same room. */
const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const TOY = {
  tower(s, roll) { for (let i = 0, n = 2 + Math.floor(roll() * 4), z = 0; i < n; i++, z += 34) { const c = TOYS[Math.floor(roll() * 6)], o = s.o.slice(); s.at(o[0], o[1], o[2] + z, roll() * 6); s.box(0, 0, 0, 34, 34, 34, c).box(0, 0, 7, 35.5, 20, 20, shade(c, 1.35)).box(0, 0, 7, 20, 35.5, 20, shade(c, 1.35)); s.o = o; } },
  ball(s, roll) { const c = TOYS[Math.floor(roll() * 6)], r = 34 + roll() * 26; s.ball(0, 0, r - 3, r, (v, i) => (v > .38 && v < .62 ? "#fff3d6" : i % 4 < 2 ? c : shade(c, 1.2)), 0, 1, 16); },
  crayon(s, roll) { const c = TOYS[Math.floor(roll() * 6)], high = 110 + roll() * 90; s.tube(0, 0, -6, 15, 15, high, c).tube(0, 0, 14, 15.6, 15.6, 12, "#2a2f3c").tube(0, 0, high - 30, 15.6, 15.6, 10, "#2a2f3c").tube(0, 0, high - 6, 12, 3, 28, shade(c, 1.15)); },
  books(s, roll) { for (let i = 0, z = -4; i < 2 + roll() * 3; i++) { const c = TOYS[Math.floor(roll() * 6)], o = s.o.slice(), high = 18 + roll() * 14; s.at(o[0], o[1], o[2] + z, roll() * .7); s.box(0, 0, 0, 130, 94, 3, c).box(3, 0, 3, 122, 88, high, "#fff6e0").box(0, 0, high + 3, 130, 94, 3, c).box(-64, 0, 0, 4, 94, high + 6, shade(c, .85)); s.o = o; z += high + 6; } },
  rings(s) { s.tube(0, 0, -4, 46, 46, 10, "#fff3d6", 0, 16); for (let i = 0; i < 5; i++) s.ball(0, 0, 16 + i * 17, 42 - i * 6, TOYS[[0, 5, 2, 3, 1][i]], 0, .27, 16); s.ball(0, 0, 102, 13, "#f0503c"); },
  duck(s) { const c = "#ffd02e"; s.ball(0, 0, 26, 42, c, 0, .75, 14).ball(26, 0, 66, 24, c, 0, 1, 12).box(50, 0, 58, 20, 20, 7, "#ff8a1f", 0, .7).box(-40, 0, 34, 24, 26, 20, c, 0, .4); for (const y of [-1, 1]) s.ball(43, y * 12, 73, 4.5, "#1d2430", 0, 1, 6).ball(-2, y * 34, 30, 22, "#f2bd18", 0, .7, 8); },
  robot(s, roll) { const c = TOYS[Math.floor(roll() * 6)]; for (const y of [-1, 1]) s.box(0, y * 14, -2, 20, 14, 26, "#8f98ab").box(0, y * 34, 34, 13, 10, 34, "#8f98ab").box(17, y * 9, 84, 3, 9, 9, "#9ff2ff", MAT.glow); s.box(0, 0, 24, 32, 54, 46, c).box(17, 0, 34, 2, 30, 24, "#ffe9a8").box(0, 0, 72, 30, 40, 30, "#c4ccd9").tube(0, 0, 102, 1.5, 1.5, 16, "#8f98ab", 0, 5).ball(0, 0, 121, 5, "#ff4b3e", MAT.glow, 1, 8); },
  sock(s, roll) { const c = TOYS[Math.floor(roll() * 6)], b = roll() > .5 ? "#fff3d6" : TOYS[Math.floor(roll() * 6)]; s.ball(0, 0, 40, 62, (v, i) => (i % 4 < 2 ? c : b), MAT.carpet, .75, 16).tube(20, 0, 70, 34, 38, 22, c, MAT.carpet, 14).tube(20, 0, 86, 30, 30, 6.5, shade(c, .6), 0, 14); },
  spool(s, roll) { const c = TOYS[Math.floor(roll() * 6)]; s.tube(0, 0, -3, 40, 40, 9, "#e9c48c", 0, 16).tube(0, 0, 66, 40, 40, 9, "#e9c48c", 0, 16); for (let i = 0; i < 6; i++) s.tube(0, 0, 6 + i * 10, 30, 32, 10, i % 2 ? c : shade(c, .88), 0, 14); s.tube(0, 0, 75.5, 10, 10, .5, "#6b4a2a"); },
  button(s, roll) { const c = TOYS[Math.floor(roll() * 6)]; s.tube(0, 0, -2, 34, 34, 9, c, 0, 18).tube(0, 0, 7, 34, 30, 3, shade(c, 1.2), 0, 18).tube(0, 0, 8, 24, 24, 2.4, shade(c, .85), 0, 16); for (const [x, y] of [[-8, -8], [8, -8], [8, 8], [-8, 8]]) s.tube(x, y, 10, 4, 4, .8, "#2a2230", 0, 8); },
  bunny(s) { const c = "#a9a4cc"; s.ball(0, 0, 34, 44, (v, i) => (i % 2 ? c : shade(c, .85)), MAT.carpet, .85, 14); for (const y of [-1, 1]) s.ball(-2, y * 16, 82, 10, c, MAT.carpet, 2.4, 8).ball(37, y * 13, 44, 8, "#fff", MAT.glow, 1, 8).ball(43, y * 12, 44, 4, "#1d1838", 0, 1, 6); },
  torch(s) { s.o[2] += 16; const o = s.o; for (let i = 0; i < 4; i++) s.box(-50 + i * 22, 0, -16, 22, 30, 30, i % 2 ? "#ffc931" : "#e8a91d"); s.box(44, 0, -20, 24, 40, 40, "#f0503c").box(57, 0, -16, 3, 32, 32, "#fffbd0", MAT.glow); s.o = o; },
};

const World = (view3d) => {
  const loaded = new Map();

  function build(index) {
    const track = TRACKS[index], look = THEMES[index], { points } = track, count = points.length, s = new Shape(), roll = dice(91 + index * 1000), edge = WALL + CAR;
    const on = (i, side, up = 0) => { const p = points[(i + count) % count]; return [p.x - p.dy * side, p.y + p.dx * side, p.z + up]; };
    /** The floor between the roads: between the heights of the roads around it. */
    const nearest = (x, y) => { let least = Infinity, sum = 0, all = 0; for (const p of points) { const d = (p.x - x) ** 2 + (p.y - y) ** 2 + 1; if (d < least) least = d; const w = 1 / (d * d); sum += w * p.z; all += w; } return [Math.sqrt(least), sum / all]; };

    // --- The road, with a fence at the edge of the carpet ---
    for (let i = 0; i < count; i++) {
      const j = i + 1, strip = (from, to, up, colour, mat) => s.quad(on(i, from, up), on(i, to, up), on(j, to, up), on(j, from, up), colour, mat);
      strip(-edge, -HALF, 0, i % 8 < 4 ? look.verge : shade(look.verge, .95), MAT.carpet); strip(HALF, edge, 0, i % 8 < 4 ? look.verge : shade(look.verge, .95), MAT.carpet);
      strip(-HALF, HALF, 0, i % 12 < 6 ? look.road : shade(look.road, 1.05), MAT.road);
      for (const way of [-1, 1]) {
        strip(way * (HALF - 9), way * (HALF + 5), 1.6, i % 2 ? "#fff6e6" : look.fence[0], index === 2 ? MAT.glow : 0);
        const colour = look.fence[Math.floor(i / 2) % 2], high = 15, a = way * edge, b = way * (edge + 9);
        s.quad(on(i, a, 0), on(j, a, 0), on(j, a, high), on(i, a, high), colour).quad(on(i, a, high), on(j, a, high), on(j, b, high), on(i, b, high), shade(colour, 1.1)).quad(on(i, b, high), on(j, b, high), on(j, b, -60), on(i, b, -60), shade(colour, .9));
      }
      if (i % 4 < 2) strip(-3, 3, .9, look.dash, index === 2 ? MAT.glow : 0);
    }

    // --- Line and gate ---
    s.at(points[0].x, points[0].y, points[0].z, Math.atan2(points[0].dy, points[0].dx));
    for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) s.box(r * 12, -HALF + 7.5 + i * 15, .4, 12, 15, 1.4, (r + i) % 2 ? "#ffffff" : "#1d2430");
    for (const y of [-1, 1]) for (let i = 0; i < 5; i++) s.box(14, y * (HALF + 36), i * 34 - 2, 34, 34, 34, TOYS[(i * 2 + (y > 0 ? 3 : 0)) % 6]).box(14, y * (HALF + 36), i * 34 + 6, 35.5, 19, 19, "#fff3d6");
    for (let r = 0; r < 2; r++) for (let i = 0; i < 18; i++) s.box(14, -(HALF + 36) + 7.4 + i * 14.8, 168 + r * 15, 22, 14.8, 15, (r + i) % 2 ? "#ffffff" : "#1d2430");
    s.box(14, 0, 164, 26, 2 * HALF + 74, 4, "#f0503c").box(14, 0, 198, 26, 2 * HALF + 74, 4, "#f0503c");

    // --- Ramps, arrows that make you fast, and signs before sharp bends ---
    s.at(0, 0, 0);
    for (const k of track.ramps) for (let i = 0; i < RAMP.long; i++) {
      const low = i / RAMP.long * RAMP.high, high = (i + 1) / RAMP.long * RAMP.high, w = RAMP.half;
      for (let n = 0; n < 4; n++) { const a = -w + n * w / 2, b = a + w / 2; s.quad(on(k + i, a, low + 1), on(k + i, b, low + 1), on(k + i + 1, b, high + 1), on(k + i + 1, a, high + 1), (n + i) % 2 ? "#ffce2e" : "#ff8a1f"); }
      for (const side of [-w, w]) s.quad(on(k + i, side, -2), on(k + i + 1, side, -2), on(k + i + 1, side, high + 1), on(k + i, side, low + 1), "#c9581a");
      if (i === RAMP.long - 1) s.quad(on(k + i + 1, -w, -2), on(k + i + 1, w, -2), on(k + i + 1, w, high + 1), on(k + i + 1, -w, high + 1), "#a8440f");
    }
    for (const pad of track.pads) {
      const p = points[pad.k], [x, y, z] = on(pad.k, pad.side), rise = (points[pad.k + 1].z - points[pad.k - 1].z) / 80;
      s.at(x, y, z, Math.atan2(p.dy, p.dx));
      const up = (q) => [q[0], q[1], q[0] * rise + q[2]];
      s.quad(...[[-46, -38, 1.2], [46, -38, 1.2], [46, 38, 1.2], [-46, 38, 1.2]].map(up), "#22283a");
      for (const o of [-30, -2, 26]) for (const w of [-1, 1]) s.quad(...[[o + 14, 0, 2.2], [o - 8, w * 30, 2.2], [o - 22, w * 30, 2.2], [o, 0, 2.2]].map(up), "#ffe14a", MAT.glow);
    }
    for (let i = 4; i < count - 4; i += 3) {
      const a = points[(i + count - 4) % count], b = points[(i + 4) % count], bend = Math.asin(a.dx * b.dy - a.dy * b.dx), way = Math.sign(bend);
      if (Math.abs(bend) < .62) continue;
      const from = points[(i + count - 6) % count], [x, y, z] = on(i, -way * (edge + 26));
      s.at(x, y, z, Math.atan2(from.dy, from.dx));
      for (const w of [-22, 22]) s.box(3, w, -40, 4, 4, 60, "#fff3d6");
      s.box(0, 0, 16, 4, 74, 36, "#e8402f");
      for (const o of [-20, 6]) for (const h of [-1, 1]) s.quad([-2.6, way * (o + 16), 34], [-2.6, way * o, 34 + h * 14], [-2.6, way * (o - 10), 34 + h * 14], [-2.6, way * (o + 6), 34], "#ffffff", MAT.glow);
    }

    // --- The rug, which rises and falls with the road ---
    const cell = 80, wide = RUG.w / cell, high = RUG.h / cell, floor = [];
    for (let i = 0; i <= wide; i++) for (let j = 0; j <= high; j++) {
      const x = i * cell, y = j * cell, [far, z] = nearest(x, y), rim = Math.min(1, Math.min(x, y, RUG.w - x, RUG.h - y) / 240);
      floor.push([x, y, z * Math.min(1, rim + (far < edge + 90 ? 1 : 0)) - (far < edge + 90 ? 22 : 0)]);
    }
    s.at(0, 0, 0);
    for (let i = 0; i < wide; i++) for (let j = 0; j < high; j++) {
      const p = (a, b) => floor[a * (high + 1) + b], rim = i === 0 || j === 0 || i === wide - 1 || j === high - 1;
      s.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), rim ? look.edge : (i + j) % 2 ? look.rug : look.rug2, MAT.carpet);
    }
    for (const [ax, ay, bx, by] of [[0, 0, RUG.w, 0], [0, RUG.h, RUG.w, RUG.h], [0, 0, 0, RUG.h], [RUG.w, 0, RUG.w, RUG.h]]) s.quad([ax, ay, 0], [bx, by, 0], [bx, by, -30], [ax, ay, -30], shade(look.edge, .8));

    // --- Toys on the rug ---
    const things = [];
    for (const [kind, size, tries] of look.things) for (let i = 0; i < tries; i++) {
      const x = 120 + roll() * (RUG.w - 240), y = 120 + roll() * (RUG.h - 240), a = roll() * 6.3, [far, z] = nearest(x, y);
      if (far < edge + size + 26 || things.some((t) => Math.hypot(t[0] - x, t[1] - y) < t[2] + size + 14)) continue;
      things.push([x, y, size]);
      s.at(x, y, z * Math.min(1, Math.min(x, y, RUG.w - x, RUG.h - y) / 240), a);
      TOY[kind](s, roll);
    }
    room(s, index, look, roll);
    if (index === 2) for (let i = 0; i < count; i += 5) for (const way of [-1, 1]) { // Lights along the road
      const [x, y, z] = on(i, way * (edge + 14));
      s.at(x, y, z).tube(0, 0, -30, 2, 2, 84, "#2d2659", 0, 5).ball(0, 0, 58, 8, ["#ffd977", "#ff8fc8", "#7df0ff"][i / 5 % 3 | 0], MAT.glow, 1, 8);
    }
    return { mesh: view3d.load(s), light: look.light };
  }

  // The room around the rug. You are the size of a toy, so everything is huge.
  function room(s, index, look, roll) {
    const m = [2400, 420, 1500][index], x0 = -m, y0 = -m, x1 = RUG.w + m, y1 = RUG.h + m, low = -30, plank = 260;
    s.at(0, 0, 0);
    for (let y = y0, i = 0; y < y1; y += plank, i++) s.quad([x0, y, low], [x1, y, low], [x1, Math.min(y1, y + plank), low], [x0, Math.min(y1, y + plank), low], shade(look.floor, [1, .94, 1.04][i % 3]), MAT.wood);
    const walls = (from, to, colour, mat) => { for (const [ax, ay, bx, by] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]]) s.quad([ax, ay, from], [bx, by, from], [bx, by, to], [ax, ay, to], colour, mat); };
    if (index === 0) {
      walls(low, 260, "#fff6e6"); walls(260, 290, "#e6d8bd"); walls(290, 3600, look.wall);
      for (let i = 0; i < 26; i++) for (const y of [y0 + 4, y1 - 4]) s.box(x0 + i * 400 + 100, y, 290, 110, 4, 3300, shade(look.wall, 1.07)); // Striped wallpaper
      const frame = (x, y, w, sideways) => { const b = (o, z, a, h, d, c, mat) => (sideways ? s.box(x, y + o, z, d, a, h, c, mat) : s.box(x + o, y, z, a, d, h, c, mat)); b(0, 800, w + 160, 1560, 30, "#fff6e6"); b(0, 880, w, 1400, 44, "#8fd4ff", MAT.glow); for (const [o, z, a, h] of [[-.2, 1500, .34, 90], [-.12, 1570, .2, 90], [.22, 1200, .3, 80], [.28, 1270, .16, 70]]) b(o * w, z, a * w, h, 50, "#ffffff", MAT.glow); b(0, 880, 40, 1400, 60, "#fff6e6"); b(0, 1560, w, 40, 60, "#fff6e6"); };
      frame(1500, y0 + 10, 1500, false); frame(3700, y0 + 10, 1500, false); frame(x0 + 10, 1500, 1500, true);
      // A bed, a wardrobe, a shelf and a toy chest
      s.at(RUG.w + 1350, RUG.h / 2, low); for (const y of [-1300, 1300]) for (const x of [-800, 900]) s.box(x, y, 0, 120, 120, 420, "#b5713a"); s.box(0, 0, 330, 1900, 2760, 130, "#c98246").box(0, 0, 460, 1820, 2680, 260, "#fff6e6").box(-120, 180, 520, 1720, 2360, 260, "#5aa2ef", MAT.carpet).box(-990, 180, 200, 40, 2360, 560, "#5aa2ef", MAT.carpet).box(0, -1040, 700, 1200, 480, 200, "#ffffff", 0, .85).box(0, -1420, 300, 1960, 90, 1200, "#b5713a");
      s.at(900, RUG.h + 1900, low).box(0, 0, 0, 1700, 700, 2600, "#e8b06f").box(-420, -356, 120, 780, 20, 2380, "#f3c68c").box(420, -356, 120, 780, 20, 2380, "#f3c68c").ball(-80, -385, 1250, 46, "#b5713a").ball(80, -385, 1250, 46, "#b5713a");
      s.at(3400, RUG.h + 1950, low).box(0, 0, 0, 2000, 520, 60, "#b5713a"); for (const x of [-1000, 1000]) s.box(x, 0, 0, 60, 520, 2100, "#b5713a");
      for (let r = 0; r < 3; r++) { s.box(0, 0, 650 + r * 700, 2000, 520, 50, "#b5713a"); for (let x = -920; x < 880;) { const w = 60 + roll() * 90, h = 380 + roll() * 200; s.box(x + w / 2, 0, 60 + r * 700 - (r ? 60 : 0) + (r ? 50 : 0), w, 380, h, TOYS[Math.floor(roll() * 6)]); x += w + 8; } }
      s.at(-1300, 900, low, .2).box(0, 0, 0, 700, 1100, 520, "#f0503c").box(0, 0, 520, 760, 1160, 90, "#ffc931").ball(120, -240, 700, 190, "#3b8df0").ball(60, 260, 680, 160, "#35b56a");
    } else if (index === 1) {
      walls(low, 760, "#d59a5e", MAT.wood); walls(760, 800, "#f0c388"); walls(800, 5200, "#f6dcb4");
      for (const [x, y, w, d] of [[RUG.w / 2, y0 - 60, x1 - x0, 120], [RUG.w / 2, y1 + 60, x1 - x0, 120], [x0 - 60, RUG.h / 2, 120, y1 - y0], [x1 + 60, RUG.h / 2, 120, y1 - y0]]) s.box(x, y, 780, w, d, 30, "#e9b57a", MAT.wood);
      for (let i = 0; i < 60; i++) { const side = i % 4, along = roll(), x = side < 2 ? x0 + along * (x1 - x0) : side === 2 ? x0 + 170 : x1 - 170, y = side >= 2 ? y0 + along * (y1 - y0) : side ? y1 - 170 : y0 + 170; s.at(x, y, low, roll() * 6, 2 + roll() * 1.2); TOY.sock(s, roll); }
    } else {
      walls(low, 1150, look.wall); s.quad([x0, y0, 1150], [x1, y0, 1150], [x1, y1, 1150], [x0, y1, 1150], "#2b2450");
      for (let x = x0 + 200; x < x1; x += 520) s.box(x, RUG.h / 2, 1040, 200, y1 - y0, 60, "#4a3a63", MAT.wood); // The slats of the bed
      for (const x of [x0 + 300, x1 - 300]) for (const y of [y0 + 300, y1 - 300]) s.box(x, y, low, 340, 340, 1100, "#5a4673", MAT.wood);
      for (let y = y0 + 700; y < y1 - 500; y += 420) s.box(x1 - 20, y, low + 40, 20, 330, 150, "#ffd9a0", MAT.glow); // Light from the room
      for (let i = 0; i < 90; i++) s.at(x0 + roll() * (x1 - x0), y0 + roll() * (y1 - y0), 1000).ball(0, 0, 0, 7 + roll() * 9, ["#ffd977", "#ff8fc8", "#7df0ff", "#ffffff"][i % 4], MAT.glow, 1, 6);
    }
  }

  // --- Cars and things on the road ---
  const make = (paint) => { const s = new Shape(); paint(s); return view3d.load(s); }, P = MAT.paint, W = "#ffffff";
  const parts = {
    body: make((s) => {
      s.box(0, 0, 4, 46, 17, 3, "#2a2f3c").box(15, 0, 6, 17, 15, 7, W, P, .82).box(15, 0, 12.4, 14, 4, 1.2, "#fff6e6").box(24, 0, 4, 4, 25, 5, "#fff6e6").box(24.5, 0, 5.6, 4.2, 25.4, 1.6, W, P);
      for (const y of [-1, 1]) s.box(-1, y * 10.5, 5, 21, 6, 7, W, P, .85).box(-20, y * 4, 9, 9, 3, 3, "#c4ccd9").box(-24.4, y * 4, 9.6, 1, 2, 2, "#ff8a1f", MAT.glow).box(25, y * 9, 9, 2, 4, 3, "#fffbd0", MAT.glow).box(-20, y * 9, 8, 2, 2, 13, "#2a2f3c").box(14, y * 10, 5, 3, 8, 2, "#2a2f3c").box(-14, y * 10, 5, 3, 8, 2, "#2a2f3c");
      s.box(-16, 0, 7, 10, 14, 8, "#3b4256").box(-16, 0, 15, 7, 10, 2, "#c4ccd9").box(-21, 0, 20, 7, 26, 2, W, P).box(-21, 0, 22, 2, 26, 3, "#fff6e6");
    }),
    seat: make((s) => s.box(-9.5, 0, 7, 3, 13, 14, "#2a2f3c", 0, .9)),
    driver: make((s) => {
      s.box(-5, 0, 7, 8, 11, 11, W, P, .75).ball(-4, 0, 24, 7.4, (v) => (v > .5 ? W : "#ffd9b0"), 0, 1, 12);
      s.ball(-4.4, 0, 25, 8, W, P, .95, 12).box(2.2, 0, 21, 3.4, 10, 5, "#ffd9b0"); for (const y of [-1, 1]) s.box(4, y * 2.4, 23, .6, 1.6, 2.4, "#1d2430").box(0, y * 6, 12, 9, 2.6, 2.6, W, P);
      s.box(-4.4, 0, 32, 12, 2.4, 1.6, "#fff6e6");
    }),
    aerial: make((s) => s.tube(-5, 0, 32, .5, .5, 7, "#c4ccd9", 0, 5).ball(-5, 0, 40, 2, "#ffe14a", MAT.glow, 1, 6)),
    wheel: make((s) => s.roller(0, 0, 0, 6.4, 6.4, "#262b38", "#fff3d6", 14)),
    helm: make((s) => { // The steering wheel, facing the driver, with hands
      const ring = (i, r) => [0, Math.cos(i / 14 * 2 * Math.PI) * r, Math.sin(i / 14 * 2 * Math.PI) * r], push = (p, x) => [x, p[1], p[2]];
      for (let i = 0; i < 14; i++) { s.quad(ring(i, 4.1), ring(i + 1, 4.1), ring(i + 1, 5.1), ring(i, 5.1), "#1d2430").quad(ring(i, 5.1), ring(i + 1, 5.1), push(ring(i + 1, 5.1), 1.2), push(ring(i, 5.1), 1.2), "#333a4d").quad(ring(i, 4.1), ring(i + 1, 4.1), push(ring(i + 1, 4.1), 1.2), push(ring(i, 4.1), 1.2), "#333a4d"); }
      s.box(.6, 0, -.7, 1, 8.6, 1.4, "#3b4256").box(.6, 0, -4.4, 1, 1.4, 4.4, "#3b4256").ball(0, 0, 0, 1.3, W, P, 1, 8);
      for (const y of [-1, 1]) s.ball(-.4, y * 4.7, .6, 1.5, "#fff6e6", 0, 1.1, 8).ball(-1, y * 4, 1.4, .7, "#fff6e6", 0, 1, 6);
    }),
    present: make((s) => s.box(0, 0, -12, 24, 24, 24, "#ff6fb5").box(0, 0, -12.4, 25, 6, 24.8, "#fff3a0", MAT.glow).box(0, 0, -12.4, 6, 25, 24.8, "#fff3a0", MAT.glow).ball(0, 5, 15, 5, "#fff3a0", MAT.glow, .7, 8).ball(0, -5, 15, 5, "#fff3a0", MAT.glow, .7, 8)),
    marble: make((s) => s.ball(0, 0, 0, 12, (v, i) => ((i + Math.floor(v * 6)) % 5 < 2 ? "#ffffff" : "#2fc2ff"), 0, 1, 14)),
    jam: make((s) => { s.ball(0, 0, 1, 20, "#c4123e", 0, .2, 14); for (const [x, y, r] of [[15, 9, 9], [-14, 10, 8], [-10, -14, 9], [14, -11, 7]]) s.ball(x, y, 1, r, "#e02655", 0, .3, 8); s.ball(-5, 4, 4, 5, "#ff7a9b", MAT.glow, .3, 8); }),
    bubble: make((s) => s.ball(0, 0, 0, 34, (v) => (v > .75 ? "#ffffff" : "#8fe8ff"), MAT.glow, .9, 18)),
    shadow: make((s) => s.at(0, 0, 0, 0).quad([-26, -11, 0], [26, -11, 0], [26, 11, 0], [-26, 11, 0], "#101426", MAT.glow).quad([-20, -16, 0], [20, -16, 0], [20, 16, 0], [-20, 16, 0], "#101426", MAT.glow)),
  };

  return {
    parts,
    get(index) {
      if (!loaded.has(index)) { for (const old of loaded.values()) view3d.free(old.mesh); loaded.clear(); loaded.set(index, build(index)); }
      return loaded.get(index);
    },
    /** `inside`: the camera sits in this car, so leave the driver out. */
    car(c, inside) {
      const { x, y, z, a, pitch, lean, tint, spin } = c, [f, r, up] = view3d.facing(a, pitch, lean), at = (px, py, pz) => ({ x: x + f[0] * px + r[0] * py + up[0] * pz, y: y + f[1] * px + r[1] * py + up[1] * pz, z: z + f[2] * px + r[2] * py + up[2] * pz, a, pitch, lean, tint });
      view3d.draw(parts.body, at(0, 0, 0));
      if (!inside) { view3d.draw(parts.seat, at(0, 0, 0)); view3d.draw(parts.driver, at(0, 0, 0)); if (c.bot) view3d.draw(parts.aerial, at(0, 0, 0)); }
      for (const [px, py] of [[14, 14.5], [14, -14.5], [-14, 14.5], [-14, -14.5]]) view3d.draw(parts.wheel, { ...at(px, py, 6.4), a: a + (px > 0 ? c.s * .45 : 0), pitch: pitch - spin });
      view3d.draw(parts.helm, { ...at(3.5, 0, 15.4), pitch: pitch - .35, lean: lean + c.s * 1.1 });
    },
  };
};
