// All sounds are made here, so there are no files to load. Browsers allow sound after the first key or touch.
"use strict";
const Sound = (() => {
  let ctx = null, out, motor, motor2, motorGain, filter, skid, wind, on = true;
  try { on = localStorage.getItem("sound") !== "off"; } catch { /* The game runs without storage. */ }

  function open() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    ctx = new Audio();
    out = ctx.createGain(); out.gain.value = on ? .5 : 0; out.connect(ctx.destination);
    filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 500;
    motorGain = ctx.createGain(); motorGain.gain.value = 0;
    [motor, motor2] = ["sawtooth", "square"].map((type) => { const o = ctx.createOscillator(); o.type = type; o.connect(filter); o.start(); return o; });
    filter.connect(motorGain).connect(out);
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const hiss = (pitch, q) => { const from = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain(); from.buffer = noise; from.loop = true; band.type = "bandpass"; band.frequency.value = pitch; band.Q.value = q; gain.gain.value = 0; from.connect(band).connect(gain).connect(out); from.start(); return gain.gain; };
    skid = hiss(1500, 3); wind = hiss(500, .6);
  }
  addEventListener("keydown", open); addEventListener("pointerdown", open);

  const note = (from, to, long, type = "square", loud = .16, wait = 0) => {
    const t = ctx.currentTime + wait, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + long);
    g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(.001, t + long);
    o.connect(g).connect(out); o.start(t); o.stop(t + long);
  };
  const tunes = {
    beep: () => note(440, 440, .18), go: () => note(880, 880, .5),
    boost: () => { note(180, 900, .45, "sawtooth", .14); note(360, 1500, .4, "triangle", .14); },
    item: () => [660, 880, 1180].forEach((f, i) => note(f, f, .1, "triangle", .22, i * .07)),
    use: () => note(700, 260, .22, "triangle", .25), charge: () => note(900, 1300, .1, "triangle", .13),
    spin: () => { note(900, 120, .7, "sawtooth", .18); note(140, 60, .3, "square", .2); }, pop: () => note(500, 1800, .12, "sine", .3),
    bump: () => note(150, 60, .12, "square", .2), land: () => note(120, 50, .16, "sine", .5), lap: () => [780, 1040].forEach((f, i) => note(f, f, .14, "triangle", .22, i * .12)),
    finish: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => note(f, f, .2, "triangle", .24, i * .13)),
  };
  return {
    play(name) { if (ctx?.state === "running" && on) tunes[name](); },
    /** Every frame. `speed` is from 0 to 1, or a little more. */
    drive(running, speed, pushing, sliding) {
      if (!ctx) return;
      const t = ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, t, .05), gear = speed < .3 ? speed / .3 : speed < .62 ? .45 + (speed - .3) / .32 * .55 : .6 + (speed - .62) * .8;
      set(motor.frequency, 52 + gear * 95); set(motor2.frequency, 26 + gear * 47.5); set(filter.frequency, 240 + gear * 500 + pushing * 260);
      set(motorGain.gain, running ? .1 + pushing * .05 : 0); set(skid, running ? sliding * .22 : 0); set(wind, running ? speed * speed * .12 : 0);
    },
    toggle() { on = !on; open(); if (out) out.gain.value = on ? .5 : 0; try { localStorage.setItem("sound", on ? "on" : "off"); } catch { /* Nothing to keep it in. */ } return on; },
    get on() { return on; },
  };
})();
