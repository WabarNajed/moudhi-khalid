'use strict';
// The same 84 lines draw everything on the site. Each shape says where every line runs:
// for line i at t (0 start, 1 end) it gives [x, y, width, tone, alpha] in design units, y downwards.

const LINES = 84;
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const TONE = { ink: 0, olive: 1, mauve: 2, brass: 3, leaf: 4, clay: 5, blue: 6, soft: 7 };

// A smooth curve through points, measured so that it can be walked by distance.
function curveThrough(points, steps = 24) {
  const out = [], at = i => points[clamp(i, 0, points.length - 1)];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      const f = n => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t2 + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(points[points.length - 1].slice());
  const dist = [0];
  for (let i = 1; i < out.length; i++) dist.push(dist[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  const length = dist[dist.length - 1];
  return s => {
    s = clamp(s) * length;
    let lo = 0, hi = dist.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (dist[mid] <= s) lo = mid; else hi = mid; }
    const k = clamp((s - dist[lo]) / (dist[hi] - dist[lo] || 1));
    return [lerp(out[lo][0], out[hi][0], k), lerp(out[lo][1], out[hi][1], k)];
  };
}

// Turns a picture into printing plates: red says how much ink there is, green how much of it is the second colour.
// A drawing on light paper keeps its lines and loses its paper, by day and by night. A photograph at night is printed from its lights.
function makePlate(image, { night = false, drawing = false, spot = 'warm' }, max) {
  const iw = image.naturalWidth, ih = image.naturalHeight, k = Math.min(1, max / Math.max(iw, ih));
  const w = Math.max(2, Math.round(iw * k)), h = Math.max(2, Math.round(ih * k)), canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(image, 0, 0, w, h);
  const picture = g.getImageData(0, 0, w, h), px = picture.data, seen = new Uint32Array(256), all = w * h;
  for (let i = 0; i < px.length; i += 4) seen[Math.round(px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114)]++;
  const level = share => { let sum = 0; for (let v = 0; v < 256; v++) if ((sum += seen[v]) >= share * all) return v / 255; return 1; };
  const dark = level(0.02), white = level(0.88);
  let paper = 0; for (let v = Math.max(0, Math.floor((white - 0.1) * 255)); v < 256; v++) paper += seen[v];
  // a photograph may have been uploaded where a drawing used to be
  const lines = drawing && paper / all > 0.25;
  const pixels = new Uint8Array(px.length);
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] / 255, gr = px[i + 1] / 255, b = px[i + 2] / 255, l = r * 0.299 + gr * 0.587 + b * 0.114;
    const lit = clamp((l - dark) / (white - dark || 1));
    const ink = lines ? Math.pow(clamp((white - 0.07 - l) / (white - 0.07 - dark || 1)), 0.8) : night ? Math.pow(lit, 1.15) : Math.pow(1 - lit, 1.1);
    const second = spot === 'olive' ? smooth(0.33, 0.44, (r - b) / (r || 1)) * (1 - smooth(0.4, 0.5, (r - gr) / (r - b || 1))) : smooth(0.3, 0.48, r - b);
    pixels[i] = ink * 255; pixels[i + 1] = second * 255; pixels[i + 2] = 0; pixels[i + 3] = 255;
    px[i] = px[i + 1] = px[i + 2] = ink * 255; px[i + 3] = 255;
  }
  g.putImageData(picture, 0, 0);
  return { canvas, pixels, width: w, height: h };
}

// The outline of Saudi Arabia, longitude and latitude, drawn from Natural Earth 1:50m (public domain).
const SAUDI = ('52,19 51,18.9 50,18.7 49,18.6 48.2,18.2 47.8,17.7 47.5,17.3 47.4,17.1 47,16.95 46.7,17.3 46.1,17.25 45.4,17.3 45.2,17.4 44.4,17.4 43.9,17.3 43.5,17.5 '
  + '43.3,17.5 43.2,17.3 43.1,17 43.2,16.8 43.1,16.6 42.8,16.4 42.7,16.7 42.5,17 42.3,17.2 42.3,17.4 42.05,17.7 41.7,17.9 41.4,18.4 41.2,18.7 41.1,19.1 40.8,19.6 40.5,20 '
  + '40.1,20.3 39.7,20.4 39.5,20.7 39.1,21.3 39.1,21.7 39,22 39.1,22.4 39,22.8 38.8,23.05 38.5,23.6 38.1,24.1 37.6,24.3 37.2,24.8 37.2,25.1 36.9,25.65 36.7,26 36.5,26.1 '
  + '36.1,26.8 35.6,27.4 35.2,28 34.8,28.1 34.6,28.1 34.8,28.6 34.95,29.35 36,29.2 36.5,29.5 36.75,29.85 37.5,30 37.65,30.3 38,30.5 37,31.5 39,32 39.2,32.1 40.4,31.9 '
  + '41.3,31.5 42.1,31.1 42.9,30.5 43.8,29.85 44.7,29.2 46.4,29.1 47.4,29 47.7,28.5 48.4,28.55 48.8,27.9 48.8,27.7 49.2,27.5 49.3,27.3 49.5,27.15 50,26.8 50.15,26.65 '
  + '50,26.65 50.2,26.4 50.15,26.1 50.05,26.1 50.2,25.7 50.5,25.4 50.6,25 50.85,24.7 51.2,24.6 51.4,24.6 51.3,24.35 51.6,24.25 51.6,24.1 52,23.6 52.55,22.95 53.6,22.8 '
  + '55,22.63 55.2,22.7 55.65,22 55,20 54,19.65').split(' ').map(p => p.split(',').map(Number));

function buildShapes({ hw, hh, tall, dir, words, fonts, samples, plates }) {
  const M = samples, N = LINES;
  const half = i => i / (N - 1) * 2 - 1;

  const make = fn => {
    const data = new Float32Array(M * N * 4);
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const [x, y, w, tone, alpha] = fn(j / (M - 1), i, j), k = (i * M + j) * 4;
      data[k] = x; data[k + 1] = y; data[k + 2] = w; data[k + 3] = tone + clamp(alpha) * 0.98;
    }
    return data;
  };

  // The flower of the beginning: petals of woven lines around an empty heart.
  const flower = () => make((t, i) => {
    const a = t * TAU, band = Math.floor(i / 28), k = (i % 28) / 28 * TAU, f = i % 2 ? 1 : -1;
    const [r, tone] = [
      [0.83 + 0.1 * Math.cos(8 * a) + (0.05 + 0.05 * Math.cos(8 * a)) * Math.sin(16 * a * f + k * 2), TONE.olive],
      [0.585 + 0.055 * Math.cos(8 * a + Math.PI) + 0.085 * Math.sin(8 * a * f + k), TONE.clay],
      [0.4 + 0.055 * Math.sin(12 * a * f + k * 2), TONE.brass],
    ][band];
    return [Math.cos(a) * r * 30, Math.sin(a) * r * 30, 0.13, tone, 0.9];
  });

  // The same flower, open: the frame of the portrait.
  const frame = () => make((t, i) => {
    const a = t * TAU, band = Math.floor(i / 28), k = (i % 28) / 28 * TAU, f = i % 2 ? 1 : -1;
    const [r, tone] = [
      [32.6 + 1.7 * Math.cos(12 * a) + (1.5 + 1.1 * Math.cos(12 * a)) * Math.sin(24 * a * f + k * 2), TONE.olive],
      [29 + 1.9 * Math.sin(12 * a - k) + 0.6 * Math.sin(24 * a + 2 * k), TONE.clay],
      [25.7 + 1 * Math.sin(20 * a * f + k * 2), TONE.brass],
    ][band];
    return [Math.cos(a) * r, Math.sin(a) * r, 0.14, tone, 0.9];
  });

  // A calm river that parts in the middle to leave room for the words.
  const waves = () => {
    const gap = tall ? 34 : 17;
    return make((t, i) => {
      const k = half(i), side = k < 0 ? -1 : 1, y = side * (gap + Math.pow(Math.abs(k), 1.25) * (hh * 1.08 - gap));
      const swell = Math.pow(0.5 + 0.5 * Math.sin(t * 11 + i * 0.42 + hash(i) * 1.5), 4);
      return [(t * 2 - 1) * hw * 1.12, y, 0.1 + 0.5 * swell, i % 9 === 4 ? TONE.clay : i % 7 === 2 ? TONE.brass : TONE.olive, 0.95];
    });
  };

  const line = () => make((t, i) => [(t * 2 - 1) * hw * 1.12, half(i) * 0.12, 0.16, TONE.brass, 1]);

  // Engraving: even rows that swell wherever the picture is bright.
  // paint draws that picture in white, in design units measured from the middle; style says what a row does there.
  const etch = (boxH, paint, style) => {
    const span = hw * 1.06, rows = N * 4, cols = 1024, pitch = boxH / N;
    const c = document.createElement('canvas'); c.width = cols; c.height = rows;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, cols, rows);
    g.setTransform(cols / (span * 2), 0, 0, rows / boxH, cols / 2, rows / 2);
    g.fillStyle = '#fff'; paint(g);
    const px = g.getImageData(0, 0, cols, rows).data;
    const ink = (x, i, plate = 0) => {
      const u = Math.round((x / span * 0.5 + 0.5) * (cols - 1));
      let sum = 0;
      for (let a = 0; a < 4; a++) for (let b = -1; b <= 1; b++) sum += px[((i * 4 + a) * cols + clamp(u + b, 0, cols - 1)) * 4 + plate];
      return sum / (12 * 255);
    };
    return make((t, i) => {
      const x = (t * 2 - 1) * span, k = half(i);
      const fade = (1 - smooth(0.72, 1, Math.abs(k))) * (1 - smooth(0.78, 1, Math.abs(t * 2 - 1)));
      return style({ x, real: x * dir, y: k * boxH / 2, k, dark: ink(x * dir, i), under: ink(x * dir, i, 1), fade, pitch });
    });
  };

  // One word, as large as the screen allows.
  const engrave = word => {
    const boxH = tall ? 56 : 58;
    return etch(boxH, g => {
      g.font = `700 100px ${fonts.display}`; g.direction = /[\u0600-\u06ff]/.test(word) ? 'rtl' : 'ltr'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      const m = g.measureText(word), [L, R, A, D] = [m.actualBoundingBoxLeft, m.actualBoundingBoxRight, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent];
      const size = Math.min((tall ? 80 : 124) / (L + R), boxH * 0.8 / (A + D));
      g.scale(size, size); g.fillText(word, (L - R) / 2, (A - D) / 2);
    }, ({ x, y, k, dark, fade, pitch }) => [
      x, y - 0.55 * pitch * dark + Math.sin(x * 0.09 + k * 2.2) * 0.8, lerp(0.07, pitch * 0.7, dark), dark > 0.5 ? TONE.ink : TONE.brass, lerp(0.4 * fade, 1, dark),
    ]);
  };

  // The Kingdom, and a ripple that starts in Al-Qassim.
  const mapUnit = (tall ? 60 : 70) / 15.9, [mapX, mapY] = tall ? [0, -hh * 0.2] : [32, 1];
  const onMap = (lon, lat) => [(lon - 45.1) * 0.9135 * mapUnit + mapX * dir, (24.25 - lat) * mapUnit + mapY];
  const home = onMap(43.97, 26.33), now = onMap(46.7, 24.65);
  const map = () => etch(tall ? 110 : 86, g => {
    g.fillStyle = '#0f0'; g.beginPath(); SAUDI.forEach(p => g.lineTo(...onMap(...p))); g.closePath(); g.fill();
  }, ({ x, real, y, k, under, fade, pitch }) => {
    const d = Math.hypot(real - home[0], y - home[1]), e = Math.hypot(real - now[0], y - now[1]);
    const ripple = Math.exp(-d / 13) * under * smooth(2.6, 7, d);
    const spot = d < 3.4 ? 0.98 * smooth(3.4, 2.3, d) : e < 2.3 ? 0.8 * smooth(2.3, 1.4, e) : d < 4.5 || e < 3.2 ? 0.1 : 0.42;
    return [
      x, y + Math.sin(x * 0.07 + k * 3) * 0.7 * (1 - under) + Math.sin(d * 0.95) * 1.5 * ripple,
      lerp(0.07, pitch * (spot + (d < 4.5 || e < 3.2 ? 0 : 0.3) * ripple), under),
      under < 0.5 ? TONE.brass : d < 3.6 ? TONE.clay : e < 2.4 ? TONE.brass : TONE.olive, lerp(0.3 * fade, 1, under),
    ];
  });

  // Where each picture stands. A picture keeps its own proportions inside the room it is given.
  const place = (name, room) => {
    const p = plates[name], ratio = p.width / p.height, w = Math.min(room.w, room.h * ratio), h = w / ratio;
    return { name, x: room.x, y: tall ? room.y - room.h / 2 + h / 2 : room.y, w, h };
  };
  const top = -hh + 13, high = Math.min(84, hh * 0.92);
  const upper = (h = high) => ({ x: 0, y: top + h / 2, w: 86, h });
  const pics = tall ? {
    qassim: place('qassim', { x: 0, y: -hh * 0.24, w: 90, h: 46 }), riyadh: place('riyadh', upper(Math.min(104, hh * 1.08))), hands: place('hands', upper()), reader: place('reader', upper()),
    learningArt: place('learningArt', upper(Math.min(76, hh * 0.82))), learning: place('learning', { x: 0, y: -hh * 0.24, w: 90, h: 46 }), journal: place('journal', upper(Math.min(74, hh * 0.78))),
  } : {
    qassim: place('qassim', { x: 25, y: 2, w: 104, h: 66 }), riyadh: place('riyadh', { x: 36, y: 0, w: 84, h: 86 }), hands: place('hands', { x: 32, y: 1, w: 86, h: 80 }), reader: place('reader', { x: 35, y: 1, w: 86, h: 82 }),
    learningArt: place('learningArt', { x: 35, y: 2, w: 84, h: 78 }), learning: place('learning', { x: 25, y: 2, w: 104, h: 66 }), journal: place('journal', { x: 35, y: 1, w: 84, h: 78 }),
  };
  // the coarse print of a picture; the fine one is laid over it by the stage
  const print = p => etch(tall ? Math.min(hh * 2, 190) : 88, g => {
    g.drawImage(plates[p.name].canvas, p.x * dir - p.w / 2, p.y - p.h / 2, p.w, p.h);
  }, ({ x, real, y, k, dark, fade, pitch }) => {
    const edge = smooth(0, 6, p.w / 2 - Math.abs(real - p.x * dir)) * smooth(0, 6, p.h / 2 - Math.abs(y - p.y)), ink = dark * edge;
    return [x, y + Math.sin(x * 0.05 + k * 2) * 0.6, lerp(0.07, pitch * 0.7, ink), ink > 0.3 ? TONE.ink : TONE.brass, lerp(0.26 * fade, 1, Math.min(1, ink * 1.4))];
  });

  // A small moment falls into still water.
  const drop = tall ? [0, hh * 0.3] : [0, 17];
  const ripple = () => make((t, i) => {
    const a = t * TAU, k = (i + 0.4) / N, r = 1.2 + Math.pow(k, 1.45) * (tall ? hh * 1.5 : hw * 1.3);
    const crest = Math.pow(0.5 + 0.5 * Math.sin(k * TAU * 5 - 1.4), 3) * (1 - 0.6 * k), x = Math.cos(a) * r, y = drop[1] + Math.sin(a) * r * (tall ? 0.5 : 0.4);
    // the water stays quiet behind the words
    const words = 1 - 0.9 * (1 - smooth(tall ? 40 : 58, tall ? 56 : 78, Math.abs(x))) * (1 - smooth(6, 16, Math.abs(y - (tall ? -hh * 0.28 : -21))));
    return [x, y, 0.12 + 0.6 * crest * words, i < 5 ? TONE.clay : i % 6 === 3 ? TONE.brass : TONE.olive, lerp(1, 0.4, k) * words];
  });

  // Two trees on one ground, a tall one and a small one, that grow together.
  const grove = tall
    ? [{ x: -11, g: top + hh * 0.98, H: hh * 0.92 }, { x: 29, g: top + hh * 0.98, H: hh * 0.42 }]
    : [{ x: 28, g: 36, H: 68 }, { x: 62, g: 36, H: 31 }];
  const trees = () => {
    const paths = grove.flatMap((own, n) => {
      const { x, g, H } = own, boughs = n ? 5 : 9, count = n ? 26 : 58, fork = g - H * 0.34;
      // the boughs open like a hand; the ones in the middle are longer
      const arms = Array.from({ length: boughs }, (_, b) => {
        const k = b / (boughs - 1) * 2 - 1, turn = k * 1.2 + (hash(b * 3.1 + n) - 0.5) * 0.12, reach = H * ((b % 2 ? 0.44 : 0.6) - 0.17 * Math.abs(k)), dx = Math.sin(turn), dy = -Math.cos(turn);
        return curveThrough([[x + k * H * 0.3, g + 1.4], [x + k * H * 0.1, g - H * 0.015], [x + k * H * 0.045, g - H * 0.1], [x + k * H * 0.036, g - H * 0.24], [x + k * H * 0.05, fork],
          [x + dx * reach * 0.42 + k * H * 0.03, fork + dy * reach * 0.42 - H * 0.03], [x + dx * reach * 0.8, fork + dy * reach * 0.8 - H * 0.02], [x + dx * reach * 1.04, fork + dy * reach + H * 0.03 * Math.abs(k)]]);
      });
      return Array.from({ length: count }, (_, i) => {
        // each line follows its bough for a while, leaves it to one side, and ends in a leaf
        const b = i % boughs, j = Math.floor(i / boughs), of = Math.ceil(count / boughs), arm = arms[b], off = lerp(1, 0.52, j / (of - 1)), side = j === 0 ? 0 : j % 2 ? 1 : -1;
        const p = arm(off), q = arm(off - 0.03), dx = p[0] - q[0], dy = p[1] - q[1], d = Math.hypot(dx, dy) || 1, fx = dx / d, fy = dy / d, swing = side * 0.95, c = Math.cos(swing), s = Math.sin(swing);
        const to = [fx * c - fy * s, fx * s + fy * c], twig = side ? H * 0.035 : 0.01;
        return { arm, off, lane: (j - (of - 1) / 2) * H * 0.0052, p, tip: [p[0] + to[0] * twig + fx * twig * 0.6, p[1] + to[1] * twig + fy * twig * 0.6], to, size: H * (n ? 0.115 : 0.088) * (0.85 + 0.3 * hash(i * 1.9)), bloom: i % 11 === 4, n };
      });
    });
    return make((t, i) => {
      const p = paths[i], grown = t / 0.72;
      if (grown < 1) {
        const at = grown * p.off, [x, y] = p.arm(at), [x2, y2] = p.arm(at + 0.004), d = Math.hypot(x2 - x, y2 - y) || 1, lane = p.lane * (1 - 0.6 * grown);
        return [x - (y2 - y) / d * lane, y + (x2 - x) / d * lane, lerp(0.24, 0.15, smooth(0.3, 0.9, grown)), at < 0.45 ? TONE.brass : TONE.olive, lerp(0.7, 1, smooth(0, 0.12, t))];
      }
      if (t < 0.77) { const k = (t - 0.72) / 0.05; return [lerp(p.p[0], p.tip[0], k), lerp(p.p[1], p.tip[1], k), 0.15, TONE.olive, 1]; }
      // the leaf is drawn three times, each time a little smaller, so that it has veins; a few of them are blossoms
      const u = (t - 0.77) / 0.23 * 3, ring = Math.min(2, Math.floor(u)), a = (u - ring) * TAU, wide = [0.24, 0.14, 0.05][ring];
      const along = (1 - Math.cos(a)) / 2 * p.size, across = Math.sin(a) * p.size * wide * (1.15 - 0.35 * Math.cos(a)), [dx, dy] = p.to;
      return [p.tip[0] + dx * along - dy * across, p.tip[1] + dy * along + dx * across, p.bloom ? 0.36 : 0.24, p.bloom ? TONE.clay : i % 3 ? TONE.leaf : TONE.olive, 1];
    });
  };
  // Four interests, four drawings of 21 lines each: a heart, a sprout, a book and a star that opens.
  const emblems = () => {
    // on a phone two rows share the room under the title: a drawing and about 25 units of words, twice
    const R = tall ? Math.min(15.5, (hh * 2 - 87) / 4) : 13.5, left = Math.max(0, hh * 2 - 81 - 4 * R), y1 = -hh + 28 + R + Math.min(8, left * 0.15), y2 = y1 + 2 * R + 25 + Math.min(16, left * 0.4);
    const spots = tall ? [[21.5, y1], [-21.5, y1], [21.5, y2], [-21.5, y2]].map(([x, y]) => [-x, y]) : [[-55, -7], [-18.4, -7], [18.4, -7], [55, -7]];
    const tones = [TONE.clay, TONE.leaf, TONE.blue, TONE.brass];
    const data = make((t, i) => {
      const n = Math.floor(i / 21), k = i % 21, [cx, cy] = spots[n], a = t * TAU;
      let x, y, wide = 0.17;
      if (n === 0) {
        const s = (0.2 + 0.8 * (k + 1) / 21) * (1 + 0.025 * Math.sin(9 * a + k * 0.9)); wide = k === 20 ? 0.4 : 0.17;
        x = Math.pow(Math.sin(a), 3) * s; y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16 * s - 0.06;
      } else if (n === 1) {
        if (k < 3) { x = Math.sin(t * 2.6) * 0.07 + (k - 1) * 0.022; y = 1 - t * 1.02; wide = 0.3; }
        else {
          const side = k < 12 ? 1 : -1, j = ((k - 3) % 9) / 8 * 2 - 1, tip = side > 0 ? [0.94, -0.84] : [-0.8, -0.52], b = Math.sin(Math.PI * Math.pow(t, 0.85)) * 0.36 * j;
          const L = Math.hypot(...tip); x = tip[0] * t - tip[1] / L * b; y = tip[1] * t + tip[0] / L * b * side * side + (side > 0 ? -0.02 : 0.24); wide = Math.abs(j) > 0.95 ? 0.32 : 0.16;
        }
      } else if (n === 2) {
        if (k === 20) { x = 0; y = lerp(-0.42, 0.66, t); wide = 0.36; }
        else { const side = k < 10 ? 1 : -1, j = (k % 10) / 9; x = side * t * 1.02; y = 0.62 - j * 1.06 - 0.24 * Math.sin(Math.PI * Math.pow(t, 0.72)) + 0.06 * t; wide = j === 0 || j === 1 ? 0.34 : 0.17; }
      } else {
        const s = (k + 1) / 21, turn = a + (1 - s) * 0.9; wide = k === 20 ? 0.34 : 0.17;
        const r = (0.12 + 0.88 * s) * (0.8 + 0.2 * Math.cos(8 * a)); x = Math.cos(turn) * r; y = Math.sin(turn) * r;
      }
      return [cx + x * R * dir, cy + y * R, wide, tones[n], 0.95];
    });
    return { data, spots, R, tones };
  };

  const seal = tall ? { x: 0, y: -hh + 13 + Math.min(20, hh * 0.21), k: Math.min(20, hh * 0.21) / 28 } : { x: clamp(hw - 40, 38, 56), y: 0, k: 1.12 };
  const em = emblems();
  const data = { flower: flower(), frame: frame(), waves: waves(), line: line(), map: map(), ripple: ripple(), trees: trees(), emblems: em.data };
  for (const p of Object.values(pics)) data[p.name] = print(p);
  words.forEach((w, i) => { data[`word${i}`] = engrave(w); });
  return { data, pics, home, now, drop, grove, emblems: em, seal, top };
}
