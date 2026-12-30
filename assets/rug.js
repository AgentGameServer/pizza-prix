// Draws the rug, the road and the cars. It decides nothing.
"use strict";
const COLOURS = ["#ff4b3e", "#2f8cff", "#ffce2e", "#a85cff", "#ff8a1f", "#19c9b5", "#ff6fb5", "#f4f4f4", "#7a5230", "#9be22d", "#3d4654"];

const Rug = (() => {
  const looks = new Map();

  /** Always the same "random" numbers, so everyone sees the same rug. */
  const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  /** The road as a path, and the things on the carpet, for one track. */
  function look(index) {
    if (looks.has(index)) return looks.get(index);
    const { points } = TRACKS[index], road = new Path2D(), roll = dice(77 + index * 1000), things = [];
    points.forEach((p, i) => (i ? road.lineTo(p.x, p.y) : road.moveTo(p.x, p.y)));
    road.closePath();
    const clear = (x, y, size) => x > size + 40 && y > size + 40 && x < RUG.w - size - 40 && y < RUG.h - size - 40 &&
      points.every((p) => Math.hypot(p.x - x, p.y - y) > WALL + size) && things.every((t) => Math.hypot(t.x - x, t.y - y) > t.size + size + 8);
    for (const [kind, size, tries] of [["pond", 120, 60], ["house", 62, 110], ["tree", 34, 260], ["flower", 13, 200]]) for (let i = 0; i < tries; i++) {
      const x = roll() * RUG.w, y = roll() * RUG.h, scale = .8 + roll() * .4, tint = Math.floor(roll() * 4);
      if (clear(x, y, size * scale)) things.push({ kind, x, y, size: size * scale, tint });
    }
    looks.set(index, { road, things });
    return looks.get(index);
  }

  const circle = (pen, x, y, r, fill) => { pen.fillStyle = fill; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill(); };
  const block = (pen, x, y, w, h, r, fill) => { pen.fillStyle = fill; pen.beginPath(); pen.roundRect(x, y, w, h, r); pen.fill(); };

  const draw = {
    pond(pen, { x, y, size }) {
      pen.fillStyle = "#e9dca8"; pen.beginPath(); pen.ellipse(x, y, size, size * .72, .3, 0, 7); pen.fill();
      pen.fillStyle = "#4fb7e8"; pen.beginPath(); pen.ellipse(x, y, size * .88, size * .6, .3, 0, 7); pen.fill();
      pen.strokeStyle = "#a9e1fa"; pen.lineWidth = 5; pen.lineCap = "round";
      for (const [a, b] of [[-.4, -.15], [.1, .12], [-.15, .3]]) { pen.beginPath(); pen.moveTo(x + a * size, y + b * size); pen.lineTo(x + (a + .35) * size, y + b * size); pen.stroke(); }
    },
    house(pen, { x, y, size, tint }) {
      const s = size * .72, roof = ["#e4573d", "#e99b2d", "#5672c9", "#b4569b"][tint];
      block(pen, x - s + 7, y - s * .8 + 9, s * 2, s * 1.6, 6, "rgb(20 60 40 / .28)");
      block(pen, x - s, y - s * .8, s * 2, s * 1.6, 6, roof);
      pen.fillStyle = "rgb(0 0 0 / .16)"; pen.fillRect(x - s, y, s * 2, s * .8);
      block(pen, x - s, y - 4, s * 2, 8, 2, "#fff3d6");
      block(pen, x + s * .35, y - s * .62, s * .3, s * .3, 2, "#7b3a2c");
    },
    tree(pen, { x, y, size, tint }) {
      circle(pen, x + 6, y + 8, size, "rgb(20 60 40 / .26)");
      circle(pen, x, y, size, ["#1f6f45", "#287f4a", "#1f6f45", "#d98a2b"][tint]);
      circle(pen, x - size * .22, y - size * .25, size * .58, ["#2e8a55", "#3a985b", "#2e8a55", "#eda844"][tint]);
    },
    flower(pen, { x, y, size, tint }) {
      for (let i = 0; i < 5; i++) circle(pen, x + Math.cos(i * 1.257) * size * .6, y + Math.sin(i * 1.257) * size * .6, size * .48, ["#fff", "#ffd4ea", "#ffe88a", "#d9d2ff"][tint]);
      circle(pen, x, y, size * .4, "#f2a01e");
    },
  };

  /** `see` is the part of the floor on screen. */
  function floor(pen, index, see) {
    const { road, things } = look(index), { points, pads } = TRACKS[index];
    pen.fillStyle = "#c89a66";
    pen.fillRect(see.x, see.y, see.w, see.h);
    pen.fillStyle = "#b98855";
    for (let y = Math.floor(see.y / 90) * 90; y < see.y + see.h; y += 90) pen.fillRect(see.x, y, see.w, 5);
    // Tassels and a border
    pen.fillStyle = "#fff3d6";
    for (let y = 12; y < RUG.h; y += 26) { pen.fillRect(-34, y, 36, 11); pen.fillRect(RUG.w - 2, y, 36, 11); }
    block(pen, 0, 0, RUG.w, RUG.h, 26, "#d9483b");
    block(pen, 22, 22, RUG.w - 44, RUG.h - 44, 18, "#fff3d6");
    block(pen, 32, 32, RUG.w - 64, RUG.h - 64, 14, "#43a868");
    pen.fillStyle = "#3d9f61";
    for (let y = 32; y < RUG.h - 40; y += 28) if (y > see.y - 28 && y < see.y + see.h) pen.fillRect(32, y, RUG.w - 64, 14);

    pen.lineJoin = pen.lineCap = "round";
    pen.strokeStyle = "#358d55"; pen.lineWidth = (WALL + CAR) * 2; pen.stroke(road);
    pen.strokeStyle = "#5cbf7d"; pen.lineWidth = (WALL + CAR) * 2 - 14; pen.stroke(road);
    pen.strokeStyle = "#fff3d6"; pen.lineWidth = HALF * 2 + 18; pen.stroke(road);
    pen.strokeStyle = "#4b5566"; pen.lineWidth = HALF * 2 + 2; pen.stroke(road);
    pen.lineCap = "butt";
    pen.strokeStyle = "#ffe9a8"; pen.lineWidth = 6; pen.setLineDash([34, 30]); pen.stroke(road); pen.setLineDash([]);

    const at = (p, paint) => { pen.save(); pen.translate(p.x, p.y); pen.rotate(Math.atan2(p.dy, p.dx)); paint(); pen.restore(); };
    at(points[0], () => {
      for (let row = 0; row < 3; row++) for (let i = 0; i < 8; i++) { pen.fillStyle = (i + row) % 2 ? "#1d2430" : "#fff"; pen.fillRect(-18 + row * 12, -HALF + i * HALF / 4, 12, HALF / 4); }
    });
    for (const pad of pads) at(points[pad.k], () => {
      block(pen, -46, pad.side - 28, 92, 56, 10, "#ffce2e");
      pen.strokeStyle = "#d9483b"; pen.lineWidth = 9; pen.lineCap = pen.lineJoin = "round";
      for (const x of [-26, 0, 26]) { pen.beginPath(); pen.moveTo(x - 8, pad.side - 15); pen.lineTo(x + 8, pad.side); pen.lineTo(x - 8, pad.side + 15); pen.stroke(); }
    });
    for (const t of things) if (t.x + t.size + 20 > see.x && t.y + t.size + 20 > see.y && t.x - t.size < see.x + see.w && t.y - t.size < see.y + see.h) draw[t.kind](pen, t);
  }

  function car(pen, { x, y, a, s, b, colour }) {
    const paint = COLOURS[colour % COLOURS.length];
    pen.save();
    pen.translate(x + 4, y + 6); pen.rotate(a);
    block(pen, -23, -13, 46, 26, 9, "rgb(20 30 40 / .3)");
    pen.restore();
    pen.save();
    pen.translate(x, y); pen.rotate(a);
    if (b) for (const side of [-6, 6]) {
      pen.fillStyle = "#ff8a1f"; pen.beginPath(); pen.moveTo(-21, side - 5); pen.lineTo(-36 - (b % 6) * 2, side); pen.lineTo(-21, side + 5); pen.fill();
    }
    for (const side of [-1, 1]) {
      block(pen, -17, side * 12 - 4, 12, 8, 3, "#1d2430");
      pen.save(); pen.translate(12, side * 12); pen.rotate(s * .45); block(pen, -6, -4, 12, 8, 3, "#1d2430"); pen.restore();
    }
    block(pen, -23, -12, 46, 24, 9, "#1d2430");
    block(pen, -21, -10, 42, 20, 7, paint);
    pen.fillStyle = "rgb(255 255 255 / .55)"; pen.fillRect(-20, -2.5, 40, 5);
    block(pen, -11, -8, 19, 16, 5, "#1d2430");
    block(pen, 1, -6.5, 5, 13, 2, "#bfe9ff");
    block(pen, -8, -6, 8, 12, 3, paint);
    circle(pen, 19, -6.5, 2.2, "#fff6c4"); circle(pen, 19, 6.5, 2.2, "#fff6c4");
    pen.restore();
  }

  function map(pen, index, cars, me, wide, high) {
    const size = wide / RUG.w;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, wide, high);
    pen.setTransform(size, 0, 0, size, 0, 0);
    pen.lineJoin = "round";
    pen.strokeStyle = "#4b5566"; pen.lineWidth = 120; pen.stroke(look(index).road);
    for (const { id, x, y, colour } of [...cars].sort((a, b) => (a.id === me) - (b.id === me))) {
      circle(pen, x, y, id === me ? 135 : 100, "#1d2430");
      circle(pen, x, y, id === me ? 100 : 72, COLOURS[colour % COLOURS.length]);
    }
  }

  return { floor, car, map, circle };
})();
