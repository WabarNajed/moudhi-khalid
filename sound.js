'use strict';
// The music of the story, made here with Web Audio and nothing recorded: a felt piano, a harp and a small bell over a slow warm chord.
// It is a lullaby in spirit: quiet when the reader rests, a little fuller while they move.

const Sound = (() => {
  const STEP = 0.21, BAR = 16; // a sixteenth, about 71 beats a minute
  let ctx, out, master, notes, pad, warm, room, air, sea, sweep, wave, drift, on = false;
  let scene = '', part = 0, q = 0, go = 0, still = 0, step = 0, base = 0, next = 0, before = 0, held = '', holding = [];

  const pitch = m => 440 * Math.pow(2, (m - 69) / 12);
  const much = (a, b) => a + (b - a) * go;

  /* ---------- the instruments ---------- */

  // over: strength of each overtone. ring: seconds until it has mostly gone. fade: how much sooner the overtones go. rise: softness of the touch.
  const KINDS = {
    felt: { over: [1, 0.3, 0.1, 0.035, 0.012], ring: 1.35, fade: 0.6, rise: 0.014 },
    harp: { over: [1, 0.42, 0.15, 0.07, 0.03], ring: 0.8, fade: 0.8, rise: 0.006 },
    bell: { over: [1, 0.05, 0, 0.06], ring: 1.1, fade: 0.9, rise: 0.007 },
  };
  const bank = {}, RATE = 24000;

  // one struck string, worked out once and then replayed at nearby heights
  function cast(kind, m) {
    const name = kind + m;
    if (bank[name]) return bank[name];
    const { over, ring, fade, rise } = KINDS[kind], long = ring * Math.pow(2, (62 - m) / 26), size = Math.round(RATE * Math.min(6, long * 4.5));
    const buffer = new AudioBuffer({ length: size, sampleRate: RATE, numberOfChannels: 1 }), d = buffer.getChannelData(0), total = over.reduce((a, b) => a + b, 0) * 2;
    // two strings a hair apart, so the note breathes as it dies away
    for (const cents of [-0.9, 0.9]) over.forEach((level, i) => {
      const k = i + 1, f = pitch(m + cents / 100) * k * (1 + 0.00012 * k * k), w = TAU * f / RATE;
      if (!level || f > RATE * 0.42) return;
      const c = Math.cos(w), s = Math.sin(w), life = long / (1 + fade * i), d1 = Math.exp(-1 / (RATE * life * 0.5)), d2 = Math.exp(-1 / (RATE * life * 1.5));
      let x = 1, y = 0, e1 = 0.68 * level / total, e2 = 0.32 * level / total;
      for (let n = 0; n < size; n++) { const z = x * c - y * s; y = x * s + y * c; x = z; e1 *= d1; e2 *= d2; d[n] += y * (e1 + e2); }
    });
    const up = Math.round(RATE * rise), down = Math.round(size * 0.15);
    for (let n = 0; n < up; n++) d[n] *= 0.5 - 0.5 * Math.cos(Math.PI * n / up);
    for (let n = 0; n < down; n++) d[size - 1 - n] *= n / down;
    return bank[name] = buffer;
  }

  const side = (pan, to) => { const p = new StereoPannerNode(ctx, { pan: clamp(pan, -0.8, 0.8) }); p.connect(to); return p; };
  function hit(kind, m, t, level, pan = 0) {
    const near = 3 * Math.round(m / 3), touch = hash(m * 0.37 + step * 1.7), g = new GainNode(ctx, { gain: level * (0.9 + 0.2 * touch) });
    const o = new AudioBufferSourceNode(ctx, { buffer: cast(kind, near), playbackRate: Math.pow(2, (m - near) / 12) });
    // a soft touch is also a darker one
    o.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 1100 + level * 6500, Q: 0.3 })).connect(g).connect(side(pan, notes));
    o.start(t + touch * 0.012);
  }
  const roll = (kind, list, t, level, gap = 0.09, pan = 0) => list.forEach((m, i) => hit(kind, m, t + i * gap, level, pan + (i / Math.max(1, list.length - 1) - 0.5) * 0.4));

  /* ---------- the harmony ---------- */

  const CHORDS = {
    G: { low: 43, pad: [43, 50, 59, 62, 67], tones: [7, 11, 2] },
    C: { low: 48, pad: [48, 55, 60, 64], tones: [0, 4, 7] },
    D: { low: 50, pad: [38, 50, 57, 62, 66], tones: [2, 6, 9] },
    Em: { low: 52, pad: [40, 52, 59, 64, 67], tones: [4, 7, 11] },
    Am: { low: 45, pad: [45, 52, 60, 64], tones: [9, 0, 4] },
    Bm: { low: 47, pad: [47, 54, 59, 62], tones: [11, 2, 6] },
  };
  for (const c of Object.values(CHORDS)) { c.up = []; for (let m = 57; m < 100; m++) if (c.tones.includes(m % 12)) c.up.push(m); }
  const up = i => CHORDS[held || 'G'].up[clamp(Math.round(i), 0, 7)];

  // a new chord grows while the old one is still leaving
  function swell(name, t) {
    if (name === held) return;
    held = name;
    for (const { o, g } of holding) { g.gain.setTargetAtTime(0, t, 0.7); o.forEach(x => x.stop(t + 5)); }
    holding = CHORDS[name].pad.map((m, i) => {
      const g = new GainNode(ctx, { gain: 0 });
      g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(i ? 0.8 : 1, t, 0.65); g.connect(side((i % 2 ? 1 : -1) * i * 0.14, pad));
      const o = [-3, 3].map(detune => { const v = new OscillatorNode(ctx, { frequency: pitch(m), detune }); v.setPeriodicWave(wave); drift.connect(v.detune); v.connect(g); v.start(t); return v; });
      return { o, g };
    });
  }

  function build(context) {
    ctx = context;
    out = new GainNode(ctx, { gain: 0 }); out.connect(ctx.destination);
    master = new GainNode(ctx, { gain: 0.42 });
    master.connect(new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 3200, gain: -5 }))
      .connect(new DynamicsCompressorNode(ctx, { threshold: -20, knee: 20, ratio: 2.5, attack: 0.02, release: 0.4 })).connect(out);

    // a warm room: the longer it rings, the darker it gets
    const long = 4, tail = ctx.createBuffer(2, ctx.sampleRate * long, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = tail.getChannelData(c); let y = 0, z = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / ctx.sampleRate, k = 1 - Math.exp(-TAU * (700 + 3000 * Math.exp(-t * 2.2)) / ctx.sampleRate);
        y += k * (Math.random() * 2 - 1 - y); z += k * (y - z);
        d[i] = z * Math.exp(-t * 1.7) * Math.min(1, t / 0.03) * Math.min(1, (long - t) * 2);
      }
    }
    room = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 170, Q: 0.3 });
    room.connect(new ConvolverNode(ctx, { buffer: tail })).connect(new GainNode(ctx, { gain: 0.55 })).connect(master);
    notes = new GainNode(ctx, { gain: 1 }); notes.connect(master); notes.connect(room);
    pad = new GainNode(ctx, { gain: 0 }); warm = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 600, Q: 0.2 });
    pad.connect(warm); warm.connect(master); warm.connect(room);
    const list = [0, 1, 0.36, 0.17, 0.08, 0.04, 0.02];
    wave = ctx.createPeriodicWave(new Float32Array(list.length), new Float32Array(list));
    const slow = new OscillatorNode(ctx, { frequency: 0.13 }); drift = new GainNode(ctx, { gain: 3 }); slow.connect(drift); slow.start();

    // a breath of air between two scenes, and slow water under the waves, both low and soft
    const hush = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), h = hush.getChannelData(0);
    for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;
    const wind = new AudioBufferSourceNode(ctx, { buffer: hush, loop: true });
    air = new GainNode(ctx, { gain: 0 }); sweep = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 300, Q: 0.7 });
    wind.connect(sweep).connect(air); air.connect(room); air.connect(master);
    sea = new GainNode(ctx, { gain: 0 }); wind.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 420, Q: 0.4 })).connect(sea); sea.connect(master); sea.connect(room);
    wind.start();
  }

  /* ---------- the scenes ---------- */

  // lines: each is two bars long, written as [eighth, note]
  function line(lines, n, t, kind, level, pan = 0) {
    if (n % 2) return;
    for (const [at, m] of lines[(n >> 5) % lines.length]) if (at === (n % 32) / 2) hit(kind, m, t, level, pan);
  }
  const ground = (n, t, level) => { if (n % BAR === 0) hit('felt', CHORDS[held].low, t, level); };
  const by = (list, bars = 1) => n => list[Math.floor(n / BAR / bars) % list.length];
  // the harp rocks up and down, like a cradle
  const rock = (n, t, level, high = 0) => { if (n % 2 === 0) hit('harp', up([1, 2, 4, 3, 5, 3, 4, 2][(n >> 1) % 8] + high), t, level, Math.sin(n * Math.PI / 16) * 0.5); };
  const shimmer = (list, back, t, level = 0.035, gap = 0.08) => roll('bell', back ? [...list].reverse() : list, t, level, gap);

  const CRADLE = [[[0, 71], [4, 74], [6, 71], [8, 69], [12, 67]], [[0, 67], [4, 71], [6, 72], [8, 74]], [[0, 76], [4, 74], [6, 71], [8, 72], [12, 69]], [[0, 71], [3, 69], [6, 66], [8, 67]]];
  const STORY = [[[0, 74], [3, 76], [6, 79], [10, 78]], [[0, 76], [4, 74], [8, 71]], [[0, 72], [3, 74], [6, 76], [10, 74]], [[0, 71], [4, 69], [8, 67]]];
  const LANDED = { words: [67, 71, 74, 79, 83], emblems: [71, 74, 78, 79] };

  // pad: how much of the chord is heard. tone: how bright it is. chord: which one, on each beat. play: what one step does.
  // marks: something that happens in the picture, where in the scene, and how it sounds.
  const SCENES = {
    open: { pad: 0.05, tone: 560, chord: by(['G', 'Em', 'C', 'D'], 2), play(n, t) { ground(n, t, much(0.08, 0.12)); line(CRADLE, n, t, 'felt', much(0.12, 0.19)); } },
    waves: { sea: true, pad: 0.05, tone: 740, chord: by(['G', 'C', 'Em', 'D']), play(n, t) { ground(n, t, much(0.08, 0.13)); rock(n, t, much(0.04, 0.085)); } },
    map: { marks: [[0.24, (t, back) => shimmer([67, 71, 74, 79], back, t)]], pad: 0.05, tone: 640, chord: by(['Em', 'C', 'G', 'D']), play(n, t) { ground(n, t, much(0.09, 0.14)); line(STORY, n, t, 'felt', much(0.08, 0.15)); if (n % 4 === 2) hit('harp', up(1 + (n >> 2) % 4), t, much(0.03, 0.06), 0.4); } },
    riyadh: { marks: [[0.4, (t, back) => roll('harp', back ? [79, 74, 71, 67, 62] : [62, 67, 71, 74, 79], t, 0.06, 0.1)]], pad: 0.055, tone: 620, chord: by(['C', 'G', 'Am', 'D']), play(n, t) { ground(n, t, much(0.09, 0.14)); if (n % 4 === 0) hit('bell', up([4, 6, 5, 7][(n >> 2) % 4]), t, much(0.025, 0.05), (n >> 2) % 2 ? 0.5 : -0.5); } },
    // two hands: two notes at a time
    hands: { pad: 0.05, tone: 560, chord: by(['Em', 'C'], 1), play(n, t) { ground(n, t, much(0.08, 0.12)); if (n % 8 === 0) { const i = [3, 4, 5, 4][(n >> 3) % 4]; hit('felt', up(i), t, much(0.09, 0.15), -0.3); hit('felt', up(i + 2), t + 0.03, much(0.05, 0.09), 0.3); } } },
    // one drop, and its circles
    ripple: { sea: true, marks: [[0.3, (t, back) => shimmer([86, 83, 79, 74, 71, 67], back, t, 0.045, 0.13)]], pad: 0.055, tone: 760, chord: by(['G', 'C']), play(n, t) { ground(n, t, much(0.07, 0.12)); const i = [0, 3, 7, 12, 18, 25].indexOf(n % 32); if (i >= 0) hit('bell', up(6 - i), t, much(0.05, 0.08) * (1 - i * 0.13), (i % 2 ? 0.2 : -0.2) * i / 2); } },
    reader: { pad: 0.052, tone: 640, chord: by(['G', 'Em', 'C', 'D'], 1), play(n, t) { ground(n, t, much(0.08, 0.13)); line(CRADLE, n, t, 'felt', much(0.1, 0.17), -0.1); if (n % 4 === 2) hit('harp', up(2 + (n >> 2) % 3), t, much(0.03, 0.06), 0.4); } },
    // the figure climbs with the trees
    trees: { marks: [[0.62, (t, back) => shimmer([74, 79, 83, 86], back, t, 0.03, 0.11)]], pad: 0.055, tone: 720, chord: by(['C', 'D', 'Em', 'G']), play(n, t) { ground(n, t, much(0.09, 0.14)); if (n % 2 === 0) hit((n >> 1) % 2 ? 'harp' : 'felt', up((n >> 1) % 4 + q * 3), t, much(0.05, 0.1), ((n >> 1) % 4 - 1.5) * 0.25); } },
    words: { pad: 0.052, tone: 620, chord: () => ['Em', 'C', 'D', 'G', 'G'][clamp(part, 0, 4)], play(n, t) { ground(n, t, much(0.09, 0.15)); if (n % 4 === 0) hit('felt', up([1, 2, 3, 2][(n >> 2) % 4]), t, much(0.05, 0.1), 0.25); } },
    emblems: { pad: 0.05, tone: 760, chord: by(['G', 'D', 'Em', 'C']), play(n, t) { ground(n, t, much(0.08, 0.13)); rock(n, t, much(0.035, 0.075), 1); } },
    library: { marks: [[0.3, (t, back) => roll('harp', back ? [83, 79, 76, 74, 71] : [71, 74, 76, 79, 83], t, 0.05, 0.08)]], pad: 0.05, tone: 700, chord: by(['C', 'G', 'Am', 'D']), play(n, t) { ground(n, t, much(0.08, 0.13)); line(STORY, n, t, 'harp', much(0.07, 0.13)); } },
    store: { pad: 0.05, tone: 740, chord: by(['G', 'C', 'D', 'G']), play(n, t) { ground(n, t, much(0.08, 0.13)); if (n % 4 === 0) hit((n >> 2) % 2 ? 'bell' : 'felt', up([2, 5, 3, 6][(n >> 2) % 4]), t, (n >> 2) % 2 ? much(0.02, 0.045) : much(0.07, 0.12), 0.2); } },
    journal: { pad: 0.05, tone: 600, chord: by(['Em', 'Bm', 'C', 'G']), play(n, t) { ground(n, t, much(0.08, 0.12)); line(STORY, n, t, 'felt', much(0.08, 0.14)); } },
    // the way home: the first melody once more
    end: { pad: 0.055, tone: 600, chord: by(['G', 'C', 'Em', 'D'], 2), play(n, t) { ground(n, t, much(0.07, 0.11)); line(CRADLE, n, t, 'felt', much(0.09, 0.15)); } },
  };

  return {
    get on() { return on; },
    toggle() {
      if (!ctx) build(new AudioContext());
      on = !on;
      if (on) { ctx.resume(); next = 0; } else setTimeout(() => { if (!on) ctx.suspend(); }, 1200);
      out.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, on ? 0.5 : 0.2);
      return on;
    },
    // nothing plays while the page is out of sight
    rest(hidden) { if (ctx && on) { if (hidden) ctx.suspend(); else ctx.resume(); } },
    // called on every drawn frame
    follow(now) {
      if (!on) return;
      const t = ctx.currentTime, fast = clamp(Math.abs(now.speed), 0, 3), dt = clamp(t - before, 0, 0.3), was = q, jump = Math.abs(now.speed) > 7; before = t;
      const wish = clamp(fast * 0.9), turn = 4 * now.mix * (1 - now.mix), changed = now.scene !== scene, s = SCENES[now.scene];
      go += (wish - go) * (1 - Math.exp(-dt / (wish > go ? 0.4 : 3.6)));
      still = wish > 0.03 ? 0 : still + dt;
      // the page breathes as one drawing turns into the next
      air.gain.setTargetAtTime(turn * clamp(fast) * 0.06, t, 0.22); sweep.frequency.setTargetAtTime(240 + 460 * now.mix, t, 0.2);
      sea.gain.setTargetAtTime(s.sea ? (0.35 + 0.65 * go) * 0.045 * (0.55 + 0.45 * Math.sin(t * 1.15)) : 0, t, 0.5);
      if (changed) {
        const first = !scene;
        go = Math.max(go, 0.5); base = Math.ceil(step / 4) * 4;
        // every turn of the page has its own sweep of the harp, upwards on the way there and downwards on the way back
        if (!first && !jump) { const c = CHORDS[s.chord(0)].up.slice(1, 6); roll('harp', now.speed < 0 ? c.reverse() : c, Math.max(t + 0.02, next + (base - step) * STEP), 0.05, 0.11); }
        scene = now.scene;
      }
      if (!changed && !jump && s.marks) for (const [at, sound] of s.marks) if ((was - at) * (now.q - at) < 0) sound(t + 0.02, now.q < at);
      q = now.q; part = now.part;
      // the chord steps back when the reader stays with a page, and further when they have been away for a while
      pad.gain.setTargetAtTime(s.pad * (still > 25 ? 0.45 : 0.75 + 0.25 * go), t, 1.2);
      warm.frequency.setTargetAtTime(s.tone + fast * 60 + turn * 260, t, 0.5);
      while (next < t + 0.14) {
        if (next < t) next = t + 0.02;
        const n = step - base;
        if (n >= 0 && !jump) {
          if (n % 4 === 0 || !held) swell(s.chord(n), next);
          // when nobody scrolls, one bar in three is played and the others are left to ring
          if (go > 0.06 || (n >> 4) % 3 === 0) s.play(n, next);
        }
        step++; next += STEP;
      }
    },
    // something lands on the page: a word or a drawing, number n (from 0)
    land(what, n, back = false) {
      if (!on || !LANDED[what]) return;
      const list = LANDED[what], m = list[clamp(n, 0, list.length - 1)], t = ctx.currentTime + 0.01, soft = back ? 0.5 : 1;
      hit(what === 'emblems' ? 'bell' : 'felt', m, t, (what === 'emblems' ? 0.07 : 0.19) * soft); hit(what === 'emblems' ? 'harp' : 'bell', m + 12, t + 0.03, 0.03 * soft, 0.2);
    },
    chime() { if (on) roll('felt', [67, 71, 74, 79], ctx.currentTime + 0.05, 0.15, 0.13); },
  };
})();
