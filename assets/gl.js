// A small 3D engine: shapes made of coloured triangles, one light, and fog. X and Y are the floor, as in drive.js, and Z is up.
"use strict";
const MAT = { plain: 0, carpet: 1, road: 2, paint: 3, glow: 4, wood: 5 }; // How a surface looks. `paint` takes the colour of the car.

const rgb = (hex) => { const n = parseInt(hex.length === 4 ? hex.slice(1).replace(/./g, "$&$&") : hex.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const shade = (hex, by) => "#" + rgb(hex).map((c) => Math.max(0, Math.min(255, Math.round(c * by))).toString(16).padStart(2, "0")).join("");

/** Collects triangles. `at` moves and turns everything added after it. */
class Shape {
  constructor() { this.spots = []; this.paints = []; this.at(0, 0, 0); }
  at(x, y, z, a = 0, size = 1) { this.o = [x, y, z, Math.cos(a) * size, Math.sin(a) * size, size]; return this; }
  tri(a, b, c, colour, mat = 0) {
    const [ox, oy, oz, cos, sin, size] = this.o, [r, g, l] = rgb(colour);
    for (const p of [a, b, c]) { this.spots.push(ox + p[0] * cos - p[1] * sin, oy + p[0] * sin + p[1] * cos, oz + p[2] * size); this.paints.push(r, g, l, mat * 32); }
    return this;
  }
  quad(a, b, c, d, colour, mat) { return this.tri(a, b, c, colour, mat).tri(a, c, d, colour, mat); }
  /** X and Y are its middle, and Z is its underside. `top` narrows the upper side. */
  box(x, y, z, sx, sy, sz, colour, mat = 0, top = 1) {
    const p = (i, j, k) => [x + i * sx / 2 * (k ? top : 1), y + j * sy / 2 * (k ? top : 1), z + k * sz], c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const [a, b] = [c[i], c[(i + 1) % 4]]; this.quad(p(...a, 0), p(...b, 0), p(...b, 1), p(...a, 1), colour, mat); }
    return this.quad(...c.map((q) => p(...q, 1)), colour, mat).quad(...c.map((q) => p(...q, 0)), colour, mat);
  }
  /** Stands on Z, from radius `r` to radius `r2` at the top. */
  tube(x, y, z, r, r2, high, colour, mat = 0, sides = 12) {
    const p = (i, s, h) => [x + Math.cos(i / sides * 2 * Math.PI) * s, y + Math.sin(i / sides * 2 * Math.PI) * s, z + h];
    for (let i = 0; i < sides; i++) { this.quad(p(i, r, 0), p(i + 1, r, 0), p(i + 1, r2, high), p(i, r2, high), colour, mat); if (r2) this.tri([x, y, z + high], p(i, r2, high), p(i + 1, r2, high), colour, mat); }
    return this;
  }
  /** Lies on its side, along Y. */
  roller(x, y, z, r, wide, colour, hub, sides = 12) {
    const p = (i, s, w) => [x + Math.cos(i / sides * 2 * Math.PI) * s, y + w, z + Math.sin(i / sides * 2 * Math.PI) * s];
    for (let i = 0; i < sides; i++) {
      this.quad(p(i, r, -wide / 2), p(i + 1, r, -wide / 2), p(i + 1, r, wide / 2), p(i, r, wide / 2), i % 3 ? colour : shade(colour, 1.5));
      for (const w of [-wide / 2, wide / 2]) { this.quad(p(i, r, w), p(i + 1, r, w), p(i + 1, r * .55, w * 1.05), p(i, r * .55, w * 1.05), colour); this.tri([x, y + w * 1.1, z], p(i, r * .55, w * 1.05), p(i + 1, r * .55, w * 1.05), i % 4 < 2 ? hub : shade(hub, .8)); }
    }
    return this;
  }
  /** `colour` can be a function of the height, from 0 to 1. */
  ball(x, y, z, r, colour, mat = 0, tall = 1, sides = 12) {
    const rings = Math.max(4, sides >> 1), p = (i, j) => { const v = j / rings * Math.PI, u = i / sides * 2 * Math.PI; return [x + Math.sin(v) * Math.cos(u) * r, y + Math.sin(v) * Math.sin(u) * r, z - Math.cos(v) * r * tall]; };
    for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
      const c = typeof colour === "function" ? colour((j + .5) / rings, i) : colour;
      if (j) this.tri(p(i, j), p(i + 1, j), p(i + 1, j + 1), c, mat);
      if (j < rings - 1) this.tri(p(i, j), p(i + 1, j + 1), p(i, j + 1), c, mat);
    }
    return this;
  }
}

const View3D = (canvas) => {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const vertex = `#version 300 es
    layout(location=0) in vec3 spot; layout(location=1) in vec4 paint;
    uniform mat4 view, model; uniform vec3 eye; out vec3 near; out vec4 colour; out vec3 place;
    void main() { vec4 p = model * vec4(spot, 1.); place = p.xyz; near = p.xyz - eye; colour = paint; gl_Position = view * vec4(near, 1.); }`;
  const pixel = `#version 300 es
    precision highp float;
    in vec3 near; in vec4 colour; in vec3 place; out vec4 result;
    uniform vec3 tint, sun, sunlight, shadow, haze; uniform float far, alpha;
    float grain(vec2 p) { p = fract(p * vec2(.1031, .1137)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x * 9.7); }
    void main() {
      float away = length(near); int mat = int(colour.a * 255. / 32. + .5); vec3 c = colour.rgb;
      if (mat == 3) c *= tint;
      vec3 n = normalize(cross(dFdx(near), dFdy(near))); if (dot(n, near) > 0.) n = -n;
      float fine = exp(-away / 260.), wide = exp(-away / 1100.);
      if (mat == 1) c *= 1. + (grain(floor(place.xy / 2.5)) - .5) * .3 * fine + (grain(floor(place.xy / 8.)) - .5) * .12 * wide;
      if (mat == 2) c *= 1. + (grain(floor(place.xy / 1.6)) - .5) * .22 * fine + (grain(floor(place.xy / 7.)) - .5) * .06 * wide;
      if (mat == 5) c *= 1. + (grain(vec2(floor(place.x / 60.), floor(place.y / 5.))) - .5) * .12 * wide;
      if (mat != 4) {
        float light = max(dot(n, sun), 0.);
        c *= mix(shadow, vec3(1.), .35 + .25 * n.z) + sunlight * light;
        if (mat == 3) c += pow(max(dot(reflect(normalize(near), n), sun), 0.), 18.) * .55;
      }
      result = vec4(mix(haze, c, exp(-pow(away / far, 2.))), alpha);
    }`;
  const program = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, pixel]]) {
    const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  }
  gl.linkProgram(program); gl.useProgram(program);
  const u = Object.fromEntries(["view", "model", "eye", "tint", "sun", "sunlight", "shadow", "haze", "far", "alpha"].map((name) => [name, gl.getUniformLocation(program, name)]));
  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  function load(shape, use = gl.STATIC_DRAW, mesh = null) {
    if (!mesh) {
      mesh = { vao: gl.createVertexArray(), spots: gl.createBuffer(), paints: gl.createBuffer() };
      gl.bindVertexArray(mesh.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.spots); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.paints); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.spots); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shape.spots), use);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.paints); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(shape.paints), use);
    mesh.count = shape.spots.length / 3;
    return mesh;
  }

  /** Forward, right and up, for something that points along `a`, looks up by `pitch` and leans by `lean`. */
  function facing(a, pitch, lean) {
    const ca = Math.cos(a), sa = Math.sin(a), cp = Math.cos(pitch), sp = Math.sin(pitch), cl = Math.cos(lean), sl = Math.sin(lean);
    const f = [ca * cp, sa * cp, sp], r = [-sa, ca, 0], up = [-ca * sp, -sa * sp, cp];
    return [f, r.map((v, i) => v * cl - up[i] * sl), up.map((v, i) => v * cl + r[i] * sl)];
  }

  let camera = null;
  const loose = {};
  return {
    load, facing,
    free(mesh) { gl.deleteVertexArray(mesh.vao); gl.deleteBuffer(mesh.spots); gl.deleteBuffer(mesh.paints); },
    /** Starts a picture. `cam`: x, y, z, a, pitch, lean, and `wide`, how much is in view. */
    begin(cam, light, wide, high) {
      if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; }
      gl.viewport(0, 0, wide, high);
      gl.clearColor(...rgb(light.haze).map((c) => c / 255), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const [f, r, up] = facing(cam.a, cam.pitch, cam.lean), ratio = wide / high, sy = 1 / Math.tan(cam.wide / 2) * Math.min(1, Math.max(.62, ratio / 1.25)), sx = sy / ratio, n = 1.5, e = 16000, q = (e + n) / (e - n);
      gl.uniformMatrix4fv(u.view, false, [r[0] * sx, up[0] * sy, f[0] * q, f[0], r[1] * sx, up[1] * sy, f[1] * q, f[1], r[2] * sx, up[2] * sy, f[2] * q, f[2], 0, 0, -2 * e * n / (e - n), 0]);
      gl.uniform3f(u.eye, cam.x, cam.y, cam.z);
      for (const key of ["sunlight", "shadow", "haze"]) gl.uniform3fv(u[key], rgb(light[key]).map((c) => c / 255));
      const size = Math.hypot(...light.sun); gl.uniform3fv(u.sun, light.sun.map((c) => c / size)); gl.uniform1f(u.far, light.far);
      camera = { cam, f, r, up, sx, sy };
    },
    draw(mesh, { x = 0, y = 0, z = 0, a = 0, pitch = 0, lean = 0, size = 1, tall = 1, tint = "#ffffff", alpha = 1 } = {}) {
      const [f, r, up] = facing(a, pitch, lean);
      gl.uniformMatrix4fv(u.model, false, [...f.map((v) => v * size), 0, ...r.map((v) => v * size), 0, ...up.map((v) => v * size * tall), 0, x, y, z, 1]);
      gl.uniform3fv(u.tint, rgb(tint).map((c) => c / 255)); gl.uniform1f(u.alpha, alpha);
      if (alpha < 1) { gl.enable(gl.BLEND); gl.depthMask(false); }
      gl.bindVertexArray(mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
      if (alpha < 1) { gl.disable(gl.BLEND); gl.depthMask(true); }
    },
    /** Small squares that face the camera, such as sparks. Each: x, y, z, size, fill. */
    dots(list, alpha) {
      if (!list.length) return;
      const { r, up } = camera, shape = loose.shape ??= new Shape();
      shape.spots.length = shape.paints.length = 0;
      for (const d of list) { const p = (i, j) => [0, 1, 2].map((n) => [d.x, d.y, d.z][n] + (r[n] * i + up[n] * j) * d.size); shape.quad(p(-1, 0), p(0, -1), p(1, 0), p(0, 1), d.fill, MAT.glow); }
      loose.mesh = load(shape, gl.DYNAMIC_DRAW, loose.mesh);
      this.draw(loose.mesh, { alpha });
    },
    /** Where a place is on the screen, from 0 to 1, and how far away. */
    spot(x, y, z) {
      const { cam, f, r, up, sx, sy } = camera, d = [x - cam.x, y - cam.y, z - cam.z], on = (v) => d[0] * v[0] + d[1] * v[1] + d[2] * v[2], deep = on(f);
      return [.5 + on(r) * sx / deep / 2, .5 - on(up) * sy / deep / 2, deep];
    },
  };
};
