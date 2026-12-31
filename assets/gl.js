// A small 3D engine on WebGL 2: smooth shapes, painted textures, one sun with shadows, one fire, reflections and glow.
// X and Y are the floor, as in drive.js, and Z is up.
"use strict";
// Each surface: [texture or -1, units per repeat, shine, bumps]. Textures are painted in textures.js.
const SURFACES = {
  matte: [-1, 1, .04, 0], gloss: [-1, 1, .55, 0], paint: [-1, 1, .9, 0], metal: [-1, 1, 1, 0], glow: [-1, 1, 0, 0],
  cloth: [0, 170, .03, .5], sauce: [1, 230, .3, 1.6], cheese: [2, 150, .32, 1.3], crust: [3, 95, .12, 1.8], wood: [4, 260, .22, .7], brick: [5, 330, .05, 2.4],
  tile: [6, 300, .6, 1.2], marble: [7, 900, .42, .1], stone: [8, 620, .1, 2.2], terracotta: [9, 520, .2, 1.4], plaster: [10, 2600, .03, .8], pesto: [11, 210, .26, 1.7],
};
const MAT = Object.fromEntries(Object.keys(SURFACES).map((name, i) => [name, i]));

const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const shade = (hex, by) => "#" + rgb(hex).map((c) => Math.max(0, Math.min(255, Math.round(c * by))).toString(16).padStart(2, "0")).join("");
const blend = (a, b, t) => { const p = rgb(a), q = rgb(b); return "#" + p.map((c, i) => Math.round(c + (q[i] - c) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, "0")).join(""); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const TAU = Math.PI * 2, DETAIL = globalThis.matchMedia?.("(pointer: coarse)").matches ? .62 : 1; // Simpler shapes on phones

/** Collects triangles. `at` moves and turns everything added after it. */
class Shape {
  constructor() { this.spots = []; this.paints = []; this.norms = []; this.at(0, 0, 0); }
  at(x, y, z, a = 0, size = 1) { this.o = [x, y, z, Math.cos(a) * size, Math.sin(a) * size, size]; return this; }
  /** Adds one corner. Without a direction `n`, the triangle is flat. */
  corner(p, n, c, mat) {
    const [ox, oy, oz, cos, sin, size] = this.o;
    this.spots.push(ox + p[0] * cos - p[1] * sin, oy + p[0] * sin + p[1] * cos, oz + p[2] * size);
    this.paints.push(c[0], c[1], c[2], mat);
    if (n) this.norms.push((n[0] * cos - n[1] * sin) / size * 127, (n[0] * sin + n[1] * cos) / size * 127, n[2] * 127, 0); else this.norms.push(0, 0, 0, 0);
  }
  tri(a, b, c, colour, mat = 0) { const paint = rgb(colour); for (const p of [a, b, c]) this.corner(p, null, paint, mat); return this; }
  quad(a, b, c, d, colour, mat) { return this.tri(a, b, c, colour, mat).tri(a, c, d, colour, mat); }
  /** X and Y are its middle, and Z is its underside. `top` narrows the upper side. */
  box(x, y, z, sx, sy, sz, colour, mat = 0, top = 1) {
    const p = (i, j, k) => [x + i * sx / 2 * (k ? top : 1), y + j * sy / 2 * (k ? top : 1), z + k * sz], c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const [a, b] = [c[i], c[(i + 1) % 4]]; this.quad(p(...a, 0), p(...b, 0), p(...b, 1), p(...a, 1), colour, mat); }
    return this.quad(...c.map((q) => p(...q, 1)), colour, mat).quad(...c.map((q) => p(...q, 0)), colour, mat);
  }
  /** A smooth surface. `f(u, v)` gives a place, for u and v from 0 to 1. `colour` can be a function of them too.
      `side`: "out" (default), "in" for a room seen from inside, or "up" for floors. */
  surf(f, nu, nv, colour, mat = 0, side = "out") {
    if (nu > 5) nu = Math.max(5, Math.round(nu * DETAIL)); if (nv > 5) nv = Math.max(4, Math.round(nv * DETAIL));
    const spots = [], norms = [], e = 1e-3, mid = [0, 0, 0];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, v = j / nv, w = Math.max(.004, Math.min(.996, v)), p = f(u, v);
      const n = cross(minus(f(u + e, w), f(u - e, w)), minus(f(u, w + e), f(u, w - e))), far = Math.hypot(...n) || 1;
      spots.push(p); norms.push([n[0] / far, n[1] / far, n[2] / far]);
      for (let k = 0; k < 3; k++) mid[k] += p[k] / (nu + 1) / (nv + 1);
    }
    let vote = 0;
    spots.forEach((p, i) => { const n = norms[i]; vote += side === "up" ? n[2] : n[0] * (p[0] - mid[0]) + n[1] * (p[1] - mid[1]) + n[2] * (p[2] - mid[2]); });
    if (vote < 0 !== (side === "in")) for (const n of norms) { n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; }
    const fixed = typeof colour === "string" ? rgb(colour) : null;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const c = fixed ?? rgb(colour((i + .5) / nu, (j + .5) / nv)), a = i * (nv + 1) + j, b = a + nv + 1;
      for (const k of [a, b, b + 1, a, b + 1, a + 1]) this.corner(spots[k], norms[k], c, mat);
    }
    return this;
  }
  ball(x, y, z, r, colour, mat = 0, tall = 1, sides = 16) { return this.surf((u, v) => [x + Math.sin(v * Math.PI) * Math.cos(u * TAU) * r, y + Math.sin(v * Math.PI) * Math.sin(u * TAU) * r, z - Math.cos(v * Math.PI) * r * tall], sides, Math.max(5, sides >> 1), colour, mat); }
  /** Turns a line of [radius, height] around, as on a potter's wheel. */
  lathe(x, y, z, line, colour, mat = 0, sides = 20) {
    const n = line.length - 1;
    return this.surf((u, v) => { const t = Math.max(0, Math.min(n - 1e-6, v * n)), i = Math.floor(t), a = line[i], b = line[i + 1], r = a[0] + (b[0] - a[0]) * (t - i); return [x + Math.cos(u * TAU) * r, y + Math.sin(u * TAU) * r, z + a[1] + (b[1] - a[1]) * (t - i)]; }, sides, n, colour, mat);
  }
  /** A box with round edges. X and Y are its middle, and Z is its underside. */
  soft(x, y, z, sx, sy, sz, colour, mat = 0, round = .22, sides = 16) {
    const bend = (n) => Math.sign(n) * Math.abs(n) ** round;
    return this.surf((u, v) => { const a = (u + .125) * TAU, b = v * Math.PI, w = bend(Math.sin(b)); return [x + w * bend(Math.cos(a)) * sx / 2, y + w * bend(Math.sin(a)) * sy / 2, z + sz / 2 - bend(Math.cos(b)) * sz / 2]; }, sides, 8, colour, mat);
  }
  /** Stretches a skin over slices along X, each [x, half its width, underside, top]. */
  loft(y, slices, colour, mat = 0, round = .55, sides = 16) {
    const n = slices.length - 1, bend = (v) => Math.sign(v) * Math.abs(v) ** round;
    this.surf((u, v) => {
      const t = Math.max(0, Math.min(n - 1e-6, v * n)), i = Math.floor(t), s = slices[i].map((a, k) => a + (slices[i + 1][k] - a) * (t - i)), a = u * TAU;
      return [s[0], y + bend(Math.cos(a)) * s[1], (s[2] + s[3]) / 2 + bend(Math.sin(a)) * (s[3] - s[2]) / 2];
    }, sides, n * 2, colour, mat);
    for (const s of [slices[0], slices[n]]) if (s[1] > 2) for (let i = 0; i < sides; i++) { const p = (k) => [s[0], y + bend(Math.cos(k / sides * TAU)) * s[1], (s[2] + s[3]) / 2 + bend(Math.sin(k / sides * TAU)) * (s[3] - s[2]) / 2]; this.tri([s[0], y, (s[2] + s[3]) / 2], p(i), p(i + 1), typeof colour === "string" ? colour : colour(0, 0), mat); }
    return this;
  }
  /** A pipe along places. */
  pipe(line, r, colour, mat = 0, sides = 8, steps = line.length * 3) {
    const n = line.length - 1, wide = typeof r === "function" ? r : () => r;
    const at = (t) => { const s = Math.max(0, Math.min(n - 1e-6, t * n)), i = Math.floor(s), f = s - i, a = line[Math.max(0, i - 1)], b = line[i], c = line[i + 1], d = line[Math.min(n, i + 2)]; return [0, 1, 2].map((k) => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3)); };
    const unit = (p) => { const l = Math.hypot(...p) || 1; return p.map((q) => q / l); };
    return this.surf((u, v) => { const c = at(v), way = unit(minus(at(Math.min(1, v + .01)), at(Math.max(0, v - .01)))), s = unit(cross(way, Math.abs(way[2]) > .9 ? [1, 0, 0] : [0, 0, 1])), t = cross(way, s), w = wide(v), x = Math.cos(u * TAU) * w, y = Math.sin(u * TAU) * w; return c.map((p, k) => p + s[k] * x + t[k] * y); }, sides, steps, colour, mat);
  }
  /** A ring. `axis` "y" stands like a wheel, "z" lies flat, and "x" faces the driver. */
  ring(x, y, z, R, r, axis, colour, mat = 0, sides = 20, thick = 8) {
    return this.surf((u, v) => { const a = u * TAU, b = v * TAU, w = R + Math.cos(b) * r, p = Math.cos(a) * w, q = Math.sin(a) * w, h = Math.sin(b) * r; return axis === "y" ? [x + p, y + h, z + q] : axis === "x" ? [x + h, y + p, z + q] : [x + p, y + q, z + h]; }, sides, thick, colour, mat);
  }
  /** A flat round plate, facing `axis`. */
  disc(x, y, z, r, axis, colour, mat = 0, sides = 18) { const p = (i) => { const a = Math.cos(i / sides * TAU) * r, b = Math.sin(i / sides * TAU) * r; return axis === "y" ? [x + a, y, z + b] : axis === "x" ? [x, y + a, z + b] : [x + a, y + b, z]; }; for (let i = 0; i < sides; i++) this.tri([x, y, z], p(i), p(i + 1), colour, mat); return this; }
  /** Cuts it into squares of the floor, so that what is out of view need not be drawn. */
  split(size) {
    const parts = new Map(), { spots, paints, norms } = this;
    for (let i = 0, v = 0; i < spots.length; i += 9, v += 12) {
      const key = Math.floor((spots[i] + spots[i + 3] + spots[i + 6]) / 3 / size) + " " + Math.floor((spots[i + 1] + spots[i + 4] + spots[i + 7]) / 3 / size);
      if (!parts.has(key)) parts.set(key, new Shape());
      const s = parts.get(key);
      for (let k = 0; k < 9; k++) s.spots.push(spots[i + k]);
      for (let k = 0; k < 12; k++) { s.paints.push(paints[v + k]); s.norms.push(norms[v + k]); }
    }
    return [...parts.values()];
  }
}

const View3D = (canvas) => {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const names = Object.keys(SURFACES), count = names.length;
  const compile = (vertex, pixel) => {
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, pixel]]) {
      const s = gl.createShader(type); gl.shaderSource(s, "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;\n" + text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(program, i); u[name.replace("[0]", "")] = gl.getUniformLocation(program, name); }
    return { program, u };
  };

  const scene = compile(`
    layout(location=0) in vec3 spot; layout(location=1) in vec4 paint; layout(location=2) in vec4 norm;
    uniform mat4 view, model, sunview; uniform vec3 eye; out vec3 near, place, dir, lit; flat out int mat; out vec3 colour;
    void main() { vec4 p = model * vec4(spot, 1.); near = p.xyz - eye; place = spot; dir = mat3(model) * norm.xyz; colour = paint.rgb; mat = int(paint.a * 255. + .5);
      lit = (sunview * vec4(p.xyz + normalize(dir + vec3(0., 0., .001)) * 1.6, 1.)).xyz * .5 + .5; gl_Position = view * vec4(near, 1.); }`, `
    in vec3 near, place, dir, lit, colour; flat in int mat; out vec4 result;
    uniform vec3 tint, sun, sunlight, sky, ground, haze, fire, firelight, eye; uniform float far, alpha; uniform vec4 surface[${count}];
    uniform sampler2DArray paints; uniform sampler2DShadow shadows;
    vec3 film(vec3 c) { c *= .72; return clamp(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14), 0., 1.); }
    float textureQueryLodish(vec2 q) { vec2 a = dFdx(q) * 512., b = dFdy(q) * 512.; return .5 * log2(max(dot(a, a), dot(b, b)) + 1e-6); }
    void main() {
      float away = length(near); vec3 v = near / away; vec4 s = surface[mat];
      vec3 fx = dFdx(near), fy = dFdy(near), flatn = normalize(cross(fx, fy));
      if (dot(flatn, v) > 0.) flatn = -flatn;
      vec3 n = dot(dir, dir) < .01 ? flatn : normalize(dir);
      if (dot(n, v) > .25) n = -n;
      vec3 c = pow(colour, vec3(2.2)); float glow = mat == ${MAT.glow} ? 1. : 0.;
      if (mat == ${MAT.paint}) c *= pow(tint, vec3(2.2));
      vec2 uv = place.xy; vec3 way = abs(n);
      if (way.z < .6) uv = way.x > way.y ? place.yz : place.xz;
      vec4 t = texture(paints, vec3(uv / s.y, max(s.x, 0.)));
      if (s.x >= 0.) {
        c *= t.rgb; glow = 1. - t.a;
        // Bumps come from a softer copy of the picture, or the edges of small things look torn
        vec2 q = uv / s.y; float e = 1. / 128., k = s.w * 7. * exp(-away / 420.), lod = max(2., textureQueryLodish(q));
        float h0 = dot(textureLod(paints, vec3(q, s.x), lod).rgb, vec3(.4)); vec2 gx = dFdx(q), gy = dFdy(q);
        vec2 slope = vec2(dot(textureLod(paints, vec3(q + vec2(e, 0.), s.x), lod).rgb, vec3(.4)) - h0, dot(textureLod(paints, vec3(q + vec2(0., e), s.x), lod).rgb, vec3(.4)) - h0) / e * k;
        float hx = dot(slope, gx), hy = dot(slope, gy);
        vec3 r1 = cross(fy, n), r2 = cross(n, fx); float det = dot(fx, r1);
        n = normalize(abs(det) * n - sign(det) * (hx * r1 + hy * r2) + n * 1e-9);
      }
      float bright = max(dot(n, sun), 0.), lightness = 1.;
      if (lit.x > 0. && lit.x < 1. && lit.y > 0. && lit.y < 1. && lit.z < 1.) {
        float sum = 0., px = 1. / 2048.;
        for (int i = 0; i < 9; i++) sum += texture(shadows, vec3(lit.xy + vec2(float(i % 3 - 1), float(i / 3 - 1)) * px * 1.3, lit.z - .0009));
        vec2 rim = smoothstep(.42, .5, abs(lit.xy - .5)); lightness = mix(sum / 9., 1., max(rim.x, rim.y));
      }
      vec3 around = mix(ground, sky, n.z * .5 + .5), light = around + sunlight * bright * lightness;
      vec3 tofire = fire - near - eye; float df = length(tofire); tofire /= df;
      light += firelight * (max(dot(n, tofire), 0.) * .8 + .2) / (1. + df * df / 640000.);
      vec3 body = c * light, refl = reflect(v, n), half1 = normalize(sun - v); float facing = pow(1. - max(dot(n, -v), 0.), 5.);
      vec3 room = mix(ground * .7, sky * 1.25, smoothstep(-.25, .5, refl.z)) + sunlight * .5 * smoothstep(.82, .9, sin(refl.x * 5. + refl.y * 3.)) * smoothstep(.1, .5, refl.z);
      float spark = pow(max(dot(n, half1), 0.), mix(10., 180., s.z)) * s.z * 1.6 * lightness * step(.0001, bright);
      if (mat == ${MAT.metal}) body = c * (room * 1.15 + light * .22) + sunlight * spark;
      else body += room * s.z * (.05 + .75 * facing) + sunlight * spark * .7;
      body = mix(body, c * (s.x >= 0. ? 3.2 : 1.5), glow);
      body = mix(haze * haze, body, exp(-pow(away / far, 1.6)));
      result = vec4(pow(film(body), vec3(1. / 2.2)), alpha < 1. ? alpha * (mat == ${MAT.gloss} ? .35 + facing * 4. : 1.) : glow * .85);
    }`);
  const dark = compile("layout(location=0) in vec3 spot; uniform mat4 sunview, model; void main() { gl_Position = sunview * model * vec4(spot, 1.); }", "void main() {}");
  const flatVertex = "out vec2 at; void main() { at = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(at * 2. - 1., 0., 1.); }";
  const soften = compile(flatVertex, "in vec2 at; out vec4 result; uniform sampler2D from; uniform vec2 by; uniform float first; void main() { vec3 sum = vec3(0.); for (int i = -5; i <= 5; i++) { vec4 c = texture(from, at + by * float(i)); vec3 l = first > .5 ? c.rgb * c.a + max(c.rgb - .93, 0.) * 1.5 : c.rgb; sum += l * exp(-float(i * i) / 11.); } result = vec4(sum / 5.6, 1.); }");
  const finish = compile(flatVertex, "in vec2 at; out vec4 result; uniform sampler2D from, blur; uniform float bloom; void main() { vec3 c = texture(from, at).rgb + texture(blur, at).rgb * bloom; vec2 d = at - .5; c *= 1. - dot(d, d) * .42; c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.08); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9, 78.2))) * 43758.5) - .5) / 255.; result = vec4(c, 1.); }");
  const blank = gl.createVertexArray();

  // --- Textures, shadows, and the picture before the glow is added ---
  const SIZE_T = matchMedia("(pointer: coarse)").matches ? 256 : 512, paints = gl.createTexture(), sheets = paintTextures(SIZE_T);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, paints);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(SIZE_T) + 1, gl.SRGB8_ALPHA8, SIZE_T, SIZE_T, sheets.length);
  sheets.forEach((sheet, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, SIZE_T, SIZE_T, 1, gl.RGBA, gl.UNSIGNED_BYTE, sheet));
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const sharpen = gl.getExtension("EXT_texture_filter_anisotropic"); if (sharpen) gl.texParameterf(gl.TEXTURE_2D_ARRAY, sharpen.TEXTURE_MAX_ANISOTROPY_EXT, 8);

  const DARK = 2048, shadows = gl.createTexture(), darkroom = gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shadows); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, DARK, DARK);
  for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, darkroom); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadows, 0);

  let film = null;
  function sheet(w, h) {
    const texture = gl.createTexture(), frame = gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texture); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, frame, w, h };
  }
  function develop(w, h) {
    if (film?.w === w && film.h === h) return;
    if (film) { for (const s of [film.plain, film.a, film.b]) { gl.deleteTexture(s.texture); gl.deleteFramebuffer(s.frame); } gl.deleteFramebuffer(film.frame); gl.deleteRenderbuffer(film.colour); gl.deleteRenderbuffer(film.depth); }
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), q = (n) => Math.max(1, Math.round(n / 4));
    film = { w, h, plain: sheet(w, h), a: sheet(q(w), q(h)), b: sheet(q(w), q(h)), frame: gl.createFramebuffer(), colour: gl.createRenderbuffer(), depth: gl.createRenderbuffer() };
    gl.bindFramebuffer(gl.FRAMEBUFFER, film.frame);
    for (const [buffer, format, spot] of [[film.colour, gl.RGBA8, gl.COLOR_ATTACHMENT0], [film.depth, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { gl.bindRenderbuffer(gl.RENDERBUFFER, buffer); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, spot, gl.RENDERBUFFER, buffer); }
  }

  function load(shape, use = gl.STATIC_DRAW, mesh = null) {
    if (!mesh) {
      mesh = { vao: gl.createVertexArray(), spots: gl.createBuffer(), paints: gl.createBuffer(), norms: gl.createBuffer() };
      gl.bindVertexArray(mesh.vao);
      for (const [i, buffer, size, type, unit] of [[0, mesh.spots, 3, gl.FLOAT, false], [1, mesh.paints, 4, gl.UNSIGNED_BYTE, true], [2, mesh.norms, 4, gl.BYTE, true]]) { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, type, unit, 0, 0); }
    }
    for (const [buffer, data] of [[mesh.spots, new Float32Array(shape.spots)], [mesh.paints, new Uint8Array(shape.paints)], [mesh.norms, new Int8Array(shape.norms)]]) { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, use); }
    mesh.count = shape.spots.length / 3;
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
    shape.spots.forEach((v, i) => { const k = i % 3; if (v < low[k]) low[k] = v; if (v > high[k]) high[k] = v; });
    mesh.mid = low.map((v, k) => (v + high[k]) / 2); mesh.reach = Math.hypot(...minus(high, low)) / 2;
    return mesh;
  }

  /** Forward, right and up, for something that points along `a`, looks up by `pitch` and leans by `lean`. */
  function facing(a, pitch, lean) {
    const ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(pitch), sp = Math.sin(pitch), cl = Math.cos(lean), sl = Math.sin(lean);
    const f = [ca * cp, sa * cp, sp], r = [-sa, ca, 0], up = [-ca * sp, -sa * sp, cp];
    return [f, r.map((v, i) => v * cl - up[i] * sl), up.map((v, i) => v * cl + r[i] * sl)];
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const identity = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), loose = {};
  let camera = null, list = [];
  gl.enable(gl.DEPTH_TEST);

  return {
    load, facing,
    /** Without the glow, for slow computers. */
    simple: false,
    free(mesh) { gl.deleteVertexArray(mesh.vao); for (const b of [mesh.spots, mesh.paints, mesh.norms]) gl.deleteBuffer(b); },
    /** Starts a picture. `cam`: x, y, z, a, pitch, lean, and `wide`, how much is in view. */
    begin(cam, light, wide, high) {
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
      const [f, r, up] = facing(cam.a, cam.pitch, cam.lean), ratio = wide / high, sy = 1 / Math.tan(cam.wide / 2) * Math.min(1, Math.max(.62, ratio / 1.25));
      camera = { cam: { ...cam }, f, r, up, sx: sy / ratio, sy, light, wide, high };
      list = [];
    },
    draw(mesh, options = {}) { list.push({ mesh, ...options }); },
    /** Small round spots that face the camera, such as sparks. Each: x, y, z, size, fill. */
    dots(all, alpha) {
      if (!all.length) return;
      const { r, up } = camera, shape = loose.shape ??= new Shape();
      shape.spots.length = shape.paints.length = shape.norms.length = 0;
      for (const d of all) { const p = (k) => { const i = Math.cos(k * TAU / 7) * d.size, j = Math.sin(k * TAU / 7) * d.size; return [d.x + r[0] * i + up[0] * j, d.y + r[1] * i + up[1] * j, d.z + r[2] * i + up[2] * j]; }, m = [d.x, d.y, d.z]; for (let k = 0; k < 7; k++) shape.tri(m, p(k), p(k + 1), d.fill, MAT.glow); }
      loose.mesh = load(shape, gl.DYNAMIC_DRAW, loose.mesh);
      this.draw(loose.mesh, { alpha, always: true });
    },
    /** Draws everything: first what the sun sees, then what you see, then the glow. */
    end() {
      const { cam, f, r, up, sx, sy, light, wide, high } = camera, eye = [cam.x, cam.y, cam.z];
      for (const d of list) {
        const { x = 0, y = 0, z = 0, a = 0, pitch = 0, lean = 0, size = 1, tall = 1 } = d;
        if (x || y || z || a || pitch || size !== 1 || tall !== 1) { const [mf, mr, mu] = facing(a, pitch, lean); d.model = [...mf.map((v) => v * size), 0, ...mr.map((v) => v * size), 0, ...mu.map((v) => v * size * tall), 0, x, y, z, 1]; d.mid = [x, y, z]; d.reach = (d.mesh.reach + Math.hypot(...d.mesh.mid)) * size * Math.max(1, tall); } else { d.model = identity; d.mid = d.mesh.mid; d.reach = d.mesh.reach; }
        const to = minus(d.mid, eye), deep = dot(to, f), slack = d.reach * 1.02;
        d.seen = d.always || deep > -slack && Math.abs(dot(to, r)) < deep / sx + slack * Math.hypot(1, 1 / sx) && Math.abs(dot(to, up)) < deep / sy + slack * Math.hypot(1, 1 / sy);
      }
      // The sun's view of the road ahead. It moves in whole pixels, so that shadows do not shimmer.
      const size = Math.hypot(...light.sun), sun = light.sun.map((v) => v / size), R = 1000, side = cross([0, 0, 1], sun), sl = Math.hypot(...side), sr = side.map((v) => v / sl), su = cross(sun, sr), step = R * 2 / DARK;
      const mid = [cam.x + f[0] * R * .72, cam.y + f[1] * R * .72, cam.z - 40], cr = Math.round(dot(mid, sr) / step) * step, cu = Math.round(dot(mid, su) / step) * step, cs = dot(mid, sun), D = 2600;
      const sunview = new Float32Array([sr[0] / R, su[0] / R, -sun[0] / D, 0, sr[1] / R, su[1] / R, -sun[1] / D, 0, sr[2] / R, su[2] / R, -sun[2] / D, 0, -cr / R, -cu / R, cs / D, 1]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, darkroom); gl.viewport(0, 0, DARK, DARK); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(dark.program); gl.uniformMatrix4fv(dark.u.sunview, false, sunview); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
      for (const d of list) {
        if (d.cast === false || d.alpha < 1) continue;
        const to = minus(d.mid, mid); if (Math.abs(dot(to, sr)) > R + d.reach || Math.abs(dot(to, su)) > R + d.reach) continue;
        gl.uniformMatrix4fv(dark.u.model, false, d.model); gl.bindVertexArray(d.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, d.mesh.count);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);

      develop(wide, high);
      gl.bindFramebuffer(gl.FRAMEBUFFER, film.frame); gl.viewport(0, 0, wide, high);
      gl.clearColor(...rgb(light.haze).map((c) => c / 255), 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const { u } = scene, n = 2, e = 16000, q = (e + n) / (e - n);
      gl.useProgram(scene.program);
      gl.uniform1i(u.paints, 0); gl.uniform1i(u.shadows, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, paints); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shadows);
      gl.uniformMatrix4fv(u.view, false, [r[0] * sx, up[0] * sy, f[0] * q, f[0], r[1] * sx, up[1] * sy, f[1] * q, f[1], r[2] * sx, up[2] * sy, f[2] * q, f[2], 0, 0, -2 * e * n / (e - n), 0]);
      gl.uniformMatrix4fv(u.sunview, false, sunview); gl.uniform3fv(u.eye, eye); gl.uniform3fv(u.sun, sun);
      for (const key of ["sunlight", "sky", "ground", "fire", "firelight"]) gl.uniform3fv(u[key], light[key]);
      gl.uniform3fv(u.haze, rgb(light.haze).map((c) => c / 255)); gl.uniform1f(u.far, light.far); gl.uniform4fv(u.surface, names.flatMap((name) => SURFACES[name]));
      const paint = (d) => { gl.uniformMatrix4fv(u.model, false, d.model); gl.uniform3fv(u.tint, rgb(d.tint ?? "#ffffff").map((c) => c / 255)); gl.uniform1f(u.alpha, d.alpha ?? 1); gl.bindVertexArray(d.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, d.mesh.count); };
      for (const d of list) if (d.seen && !(d.alpha < 1)) paint(d);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
      for (const d of list) if (d.seen && d.alpha < 1) paint(d);
      gl.disable(gl.BLEND); gl.depthMask(true);

      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, film.frame); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, film.plain.frame); gl.blitFramebuffer(0, 0, wide, high, 0, 0, wide, high, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(blank); gl.activeTexture(gl.TEXTURE2);
      const { a, b, plain } = film;
      if (!this.simple) {
        gl.useProgram(soften.program); gl.uniform1i(soften.u.from, 2); gl.viewport(0, 0, a.w, a.h);
        for (const [from, to, x, y, first] of [[plain, a, 1, 0, 1], [a, b, 0, 1, 0], [b, a, 2.2, 0, 0], [a, b, 0, 2.2, 0]]) { gl.bindTexture(gl.TEXTURE_2D, from.texture); gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame); gl.uniform2f(soften.u.by, x / a.w, y / a.h); gl.uniform1f(soften.u.first, first); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      }
      gl.useProgram(finish.program); gl.uniform1i(finish.u.from, 2); gl.uniform1i(finish.u.blur, 3); gl.uniform1f(finish.u.bloom, this.simple ? 0 : .75);
      gl.bindTexture(gl.TEXTURE_2D, plain.texture); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, b.texture);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, wide, high); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindTexture(gl.TEXTURE_2D, null); gl.enable(gl.DEPTH_TEST);
    },
    /** Where a place is on the screen, from 0 to 1, and how far away. */
    spot(x, y, z) {
      const { cam, f, r, up, sx, sy } = camera, d = [x - cam.x, y - cam.y, z - cam.z], deep = dot(d, f);
      return [.5 + dot(d, r) * sx / deep / 2, .5 - dot(d, up) * sy / deep / 2, deep];
    },
  };
};
