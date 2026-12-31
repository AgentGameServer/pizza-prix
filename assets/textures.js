// Paints the surfaces: cloth, sauce, cheese, crust and so on. Each is a square that repeats without a seam.
"use strict";
function paintTextures(wide) { // How many pixels wide each picture is
  const size = 512, skip = size / wide;
  // One picture of soft clouds, which all the others use at different sizes and places.
  const cloud = new Float32Array(size * size), hash = (x, y, n) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(n, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  for (let o = 0, cells = 4, loud = .5; o < 6; o++, cells *= 2, loud /= 1.9) for (let y = 0; y < size; y++) {
    const v = y / size * cells, j = Math.floor(v), t = v - j, ty = t * t * (3 - 2 * t);
    for (let x = 0; x < size; x++) {
      const u = x / size * cells, i = Math.floor(u), s = u - i, tx = s * s * (3 - 2 * s), i2 = (i + 1) % cells, j2 = (j + 1) % cells;
      const a = hash(i, j, o), b = hash(i2, j, o), c = hash(i, j2, o), d = hash(i2, j2, o);
      cloud[y * size + x] += loud * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
    }
  }
  const mask = size - 1, soft = (x, y) => cloud[(y & mask) * size + (x & mask)], step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  /** Scattered round spots: how far inside the nearest one, and its own number. */
  const spots = (x, y, cells, r, n) => {
    const w = size / cells, i = Math.floor(x / w), j = Math.floor(y / w); let best = 0, own = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const p = (i + a + cells) % cells, q = (j + b + cells) % cells, k = hash(p, q, n), far = Math.hypot(x - (i + a + .2 + hash(p, q, n + 1) * .6) * w, y - (j + b + .2 + hash(p, q, n + 2) * .6) * w), inside = 1 - far / (r * (.4 + k));
      if (inside > best) { best = inside; own = k; }
    }
    return [best, own];
  };
  const kinds = [
    (x, y) => { // Checked tablecloth
      const a = x < size / 2, b = y < size / 2, thread = (Math.sin(x * Math.PI / 2) * Math.sin(y * Math.PI / 2)) * .05 + (((x + y) & 3) < 2 ? .02 : -.02), c = a && b ? [178, 24, 30] : a || b ? [222, 112, 106] : [250, 240, 222];
      return c.map((v) => v * (.95 + thread + (soft(x * 2, y * 2) - .5) * .14));
    },
    (x, y) => { // Tomato sauce
      const n = soft(x, y), fine = soft(x * 4 + 90, y * 4); let c = mix([140, 22, 10], [204, 52, 22], step(.3, .75, n * .6 + fine * .4));
      const [pulp] = spots(x, y, 14, 13, 3); c = mix(c, [226, 82, 36], step(.1, .7, pulp) * .55);
      const [herb, k] = spots(x + 40, y, 22, 6, 9); if (herb > .15 && k > .8) c = mix(c, [44, 74, 22], .85);
      const [pepper, l] = spots(x, y + 30, 30, 3.2, 21); return pepper > .1 && l > .72 ? mix(c, [30, 14, 8], .7) : c;
    },
    (x, y) => { // Melted cheese
      const n = soft(x, y), fine = soft(x * 3, y * 3 + 50); let c = mix([244, 190, 82], [255, 226, 142], step(.3, .7, n));
      const [bubble, k] = spots(x, y, 9, 30, 41); if (k > .35) c = mix(c, [192, 104, 34], step(.05, .75, bubble + (fine - .5) * 1.3) * .6);
      return mix(c, [255, 246, 206], step(.62, .8, fine) * .4);
    },
    (x, y) => { // Baked crust
      const n = soft(x, y), fine = soft(x * 4, y * 4); let c = mix([196, 124, 52], [236, 184, 104], step(.25, .75, n * .7 + fine * .3));
      c = mix(c, [96, 46, 18], step(.62, .82, soft(x * 2 + 77, y * 2 + 31)) * .75); return mix(c, [255, 240, 214], step(.6, .78, soft(x + 200, y + 111)) * .45);
    },
    (x, y) => { // Wooden boards
      const board = Math.floor(y / size * 4), run = x + board * 137, k = hash(board, 7, 5), ring = Math.sin((soft(run >> 2, y * 2 + board * 60) * 16 + y / size * 30)) * .5 + .5, seam = Math.min(y % (size / 4), size / 4 - y % (size / 4));
      return mix(mix([122, 68, 32], [184, 116, 60], ring * .6 + k * .4), [48, 24, 12], 1 - step(0, 3.5, seam)).map((v) => v * (.88 + soft(run * 2, y * 8) * .24));
    },
    (x, y) => { // Bricks
      const row = Math.floor(y / size * 8), w = size / 4, h = size / 8, u = (x + (row % 2) * w / 2) % w, v = y % h, col = Math.floor(((x + (row % 2) * w / 2) % size) / w), k = hash(col, row, 11), edge = Math.min(u, w - u, v, h - v) + (soft(x * 3, y * 3) - .5) * 5;
      return mix([206, 186, 160], mix([146, 62, 36], [196, 100, 62], k).map((q) => q * (.8 + soft(x * 2, y * 2) * .4)), step(2, 5.5, edge));
    },
    (x, y) => { // Glazed wall tiles
      const w = size / 4, u = x % w, v = y % w, edge = Math.min(u, w - u, v, w - v), k = hash(Math.floor(x / w), Math.floor(y / w), 17);
      return mix([150, 140, 124], [246, 242, 230].map((q) => q * (.93 + k * .07)), step(1.5, 5, edge));
    },
    (x, y) => { // Marble with a little flour
      const n = soft(x, y), vein = Math.abs(Math.sin((x + y * 2) / size * TAU + soft(x + 60, y) * 13)), thin = Math.abs(Math.sin((x * 3 - y) / size * TAU + soft(x, y + 99) * 17));
      return mix(mix([236, 232, 224], [150, 150, 154], (1 - step(0, .16, vein)) * .55 + (1 - step(0, .07, thin)) * .3), [255, 253, 246], step(.5, .75, n) * .8);
    },
    (x, y) => { // The floor of the oven: big stones, with embers between them
      const w = size / 3, gx = Math.min(2, Math.floor(x / w)), gy = Math.min(2, Math.floor(y / w)), edge = Math.min(x - gx * w, (gx + 1) * w - x, y - gy * w, (gy + 1) * w - y) + (soft(x * 2, y * 2) - .5) * 26, k = hash(gx, gy, 23), fine = soft(x * 4, y * 4);
      const hot = (1 - step(1, 8, edge)) * step(.35, .65, soft(x + 40, y + 200)), c = mix([58, 40, 36], [104, 78, 66], k * .5 + fine * .5);
      return [...mix(mix([20, 12, 10], c, step(1, 9, edge)), [255, 106, 20], hot), 255 - hot * 235];
    },
    (x, y) => { // Terracotta floor
      const w = size / 4, u = (x + y) % w, v = (x - y + size) % w, edge = Math.min(u, w - u, v, w - v), k = hash(Math.floor(((x + y) % size) / w), Math.floor(((x - y + size) % size) / w), 31);
      return mix([120, 92, 72], mix([174, 84, 46], [214, 122, 74], k).map((q) => q * (.85 + soft(x * 2, y * 2) * .3)), step(1, 4, edge));
    },
    (x, y) => mix([232, 178, 110], [244, 200, 134], step(.25, .75, soft(x, y))).map((q) => q * (.94 + soft(x * 4, y * 4) * .1)), // Warm plaster
    (x, y) => { // Pesto
      const n = soft(x, y), fine = soft(x * 4 + 20, y * 4); let c = mix([44, 78, 18], [104, 136, 40], step(.3, .72, n * .5 + fine * .5));
      const [leaf, k] = spots(x, y, 18, 11, 51); if (k > .4) c = mix(c, [28, 58, 14], step(.05, .4, leaf) * .7);
      const [nut, l] = spots(x + 17, y + 60, 16, 7, 61); return l > .55 ? mix(c, [226, 204, 142], step(.1, .5, nut) * .85) : c;
    },
  ];
  return kinds.map((paint) => { const data = new Uint8Array(wide * wide * 4); for (let y = 0, i = 0; y < size; y += skip) for (let x = 0; x < size; x += skip, i += 4) { const c = paint(x, y); for (let k = 0; k < 3; k++) data[i + k] = c[k] < 0 ? 0 : c[k] > 255 ? 255 : c[k]; data[i + 3] = c[3] ?? 255; } return data; });
}
