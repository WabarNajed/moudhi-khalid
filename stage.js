'use strict';
// The drawing engine: raw WebGL2, no libraries.
// thread  -> the 84 lines, morphing between two shapes in the vertex shader
// label   -> words, with focus, wipe and motion blur
// finish  -> paper, glow, raster streaks, colour fringe, grain, vignette

// The papers and inks: warm cream with olive, brass and clay by day, and a deep olive night.
const DAY = { paper: [0.955, 0.938, 0.897], tones: ['#2a2c21', '#5b6a3c', '#8d5d75', '#a37833', '#74904a', '#b25c43', '#4d7488', '#6f7263'] };
const NIGHT = { paper: [0.068, 0.080, 0.055], tones: ['#f6eedb', '#b7c78c', '#dcabc0', '#e4c081', '#a8c87c', '#ec9a80', '#93bbce', '#b0b09a'] };
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

const GLSL = {
  thread: [`#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uA, uB;
uniform vec4 uPA, uPB;     // where each shape sits: x, y, scale, turn
uniform vec2 uFlip;
uniform vec4 uWA, uWB;     // swell: height, frequency, speed, twist between lines
uniform float uMix, uTime, uFrame, uBoil, uPx, uSwirl, uOpacity;
uniform vec4 uPulse;       // strength, speed, count, where along the line it stops
uniform vec4 uWindow;      // drawn part of a line in each shape
uniform vec2 uHalf;
uniform ivec2 uDim;
uniform vec3 uTones[8], uTonesB[8]; // the inks of the old paper and of the new one
uniform float uOpen;
uniform vec4 uRing;        // a wave of light: middle x and y, how far it has run 0..1, strength
out vec3 vColor; out float vAlpha; out float vSide; out float vHalf; out float vTotal;

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

vec2 swell(vec2 p, vec4 w, float k) {
  if (w.x == 0.0) return p;
  float a = p.x * w.y + uTime * w.z;
  p.y += w.x * (0.55 * sin(a + k * w.w) + 0.32 * sin(a * 1.83 - uTime * 0.43 + k * w.w * 1.7) + 0.4 * sin(a * 0.47 + k * 3.0 + uTime * 0.2));
  return p;
}
vec2 put(vec2 p, vec4 at, float flip) {
  p.x *= flip;
  float c = cos(at.w), s = sin(at.w);
  return at.xy + vec2(p.x * c - p.y * s, p.x * s + p.y * c) * at.z;
}
float ease(float x) { x = clamp(x, 0.0, 1.0); return x * x * x * (x * (x * 6.0 - 15.0) + 10.0); }
float turnOf(float t, float k, float i) {
  float late = 0.55 * (0.5 * abs(k) + 0.25 * t + 0.25 * hash(i));
  return ease(uMix * 1.55 - late);
}
vec2 spot(int j, int i, float k) {
  j = clamp(j, 0, uDim.x - 1);
  float t = float(j) / float(uDim.x - 1), m = turnOf(t, k, float(i));
  vec2 a = put(swell(texelFetch(uA, ivec2(j, i), 0).xy, uWA, k), uPA, uFlip.x);
  if (uMix <= 0.0) return a;
  vec2 b = put(swell(texelFetch(uB, ivec2(j, i), 0).xy, uWB, k), uPB, uFlip.y);
  vec2 d = b - a;
  return mix(a, b, m) + vec2(-d.y, d.x) * sin(m * 3.14159) * (hash(float(i) + 3.0) - 0.5) * uSwirl;
}
void main() {
  int j = gl_VertexID >> 1, i = gl_InstanceID;
  float side = float(gl_VertexID & 1) * 2.0 - 1.0;
  float t = float(j) / float(uDim.x - 1), k = float(i) / float(uDim.y - 1) * 2.0 - 1.0;
  float m = turnOf(t, k, float(i));
  if (uMix <= 0.0) m = 0.0;

  vec2 p = spot(j, i, k), along = spot(j + 1, i, k) - spot(j - 1, i, k);
  float len = length(along);
  vec2 n = len > 1e-5 ? vec2(-along.y, along.x) / len : vec2(0.0, 1.0);

  vec4 a = texelFetch(uA, ivec2(j, i), 0), b = texelFetch(uB, ivec2(j, i), 0);
  float shownA = smoothstep(uWindow.y + 0.004, uWindow.y - 0.004, t) * smoothstep(uWindow.x - 0.004, uWindow.x + 0.004, t);
  float shownB = smoothstep(uWindow.w + 0.004, uWindow.w - 0.004, t) * smoothstep(uWindow.z - 0.004, uWindow.z + 0.004, t);
  float alpha = mix(fract(a.w) / 0.98 * shownA, fract(b.w) / 0.98 * shownB, m);
  vColor = abs(p.y) / uHalf.y * 0.5 < uOpen * 0.53 ? mix(uTonesB[int(a.w)], uTonesB[int(b.w)], m) : mix(uTones[int(a.w)], uTones[int(b.w)], m);

  float wide = mix(a.z * uPA.z, b.z * uPB.z, m) * uPx;
  // the hand is never quite steady: twelve drawings a second
  float shake = hash(float(i) * 1.7 + floor(t * 46.0) * 0.31 + uFrame * 0.13);
  wide *= 1.0 + (shake - 0.5) * 0.3 * uBoil;
  float w1 = floor(t * 30.0), wf = fract(t * 30.0); wf = wf * wf * (3.0 - 2.0 * wf);
  p += n * uBoil * 0.11 * (mix(hash(w1 + float(i) * 5.1 + uFrame), hash(w1 + 1.0 + float(i) * 5.1 + uFrame), wf) - 0.5);

  if (uPulse.x > 0.0) {
    float run = fract(t * uPulse.z - uTime * uPulse.y + hash(float(i)) * 0.16);
    float hot = smoothstep(0.86, 0.985, run) * smoothstep(1.0, 0.985, run) * uPulse.x * (uPulse.w > 0.0 ? smoothstep(uPulse.w, uPulse.w - 0.05, t) : 1.0);
    vColor = mix(vColor, uOpen > 0.5 ? uTonesB[0] : uTones[0], hot * 0.85);
    wide *= 1.0 + hot * 2.4;
  }

  if (uRing.w > 0.0) {
    float d = distance(p, uRing.xy), wave = exp(-pow((d - uRing.z * 52.0) / 2.6, 2.0)) * (1.0 - uRing.z) * uRing.w;
    wide *= 1.0 + wave * 0.9; p.y -= wave * 0.9;
    vColor = mix(vColor, uOpen > 0.5 ? uTonesB[0] : uTones[1], wave * 0.6);
  }

  float px = max(wide, 0.95);
  vAlpha = alpha * min(1.0, wide / 0.95 + 0.12) * uOpacity;
  vHalf = px * 0.5;
  vTotal = vHalf + 1.0;
  vSide = side;
  p += n * side * vTotal / uPx;
  gl_Position = vec4(p.x / uHalf.x, -p.y / uHalf.y, 0.0, 1.0);
}`, `#version 300 es
precision highp float;
in vec3 vColor; in float vAlpha; in float vSide; in float vHalf; in float vTotal;
out vec4 color;
void main() {
  float a = clamp(vHalf - abs(vSide) * vTotal + 0.5, 0.0, 1.0) * vAlpha;
  color = vec4(vColor * a, a);
}`],

  label: [`#version 300 es
precision highp float;
uniform vec4 uBox; uniform vec2 uHalf; uniform float uPad;
out vec2 vUv; out float vRead;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec2 size = uBox.zw + 2.0 * uPad;
  vec2 p = uBox.xy - uPad + q * size;
  vUv = (q * size - uPad) / uBox.zw;
  vRead = q.x;
  gl_Position = vec4(p.x / uHalf.x, -p.y / uHalf.y, 0.0, 1.0);
}`, `#version 300 es
precision highp float;
in vec2 vUv; in float vRead;
uniform sampler2D uMap; uniform vec4 uBox;
uniform vec3 uColor, uColorB; uniform vec2 uMotion; uniform float uOpen, uTall;
uniform float uBlur, uWipe, uDir, uOpacity, uSeed;
out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ink(vec2 uv) {
  vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  return texture(uMap, uv).r * inside.x * inside.y;
}
void main() {
  float a = 0.0;
  if (uBlur < 0.02 && dot(uMotion, uMotion) < 0.002) a = ink(vUv);
  else {
    float h = hash(gl_FragCoord.xy + uSeed);
    for (int k = 0; k < 16; k++) {
      float f = (float(k) + h) / 16.0, ang = (float(k) + h) * 2.39996;
      vec2 off = vec2(cos(ang), sin(ang)) * sqrt(f) * uBlur + uMotion * (f - 0.5);
      a += ink(vUv + off / uBox.zw);
    }
    a /= 16.0;
  }
  float read = uDir > 0.0 ? vRead : 1.0 - vRead;
  a *= 1.0 - smoothstep(uWipe * 1.16 - 0.16, uWipe * 1.16, read);
  a *= uOpacity;
  color = vec4((abs(gl_FragCoord.y / uTall - 0.5) < uOpen * 0.53 ? uColorB : uColor) * a, a);
}`],

  // A picture printed as an engraving: rows that swell with the ink, a second set across the deep parts, and a plate in a second colour.
  photo: [`#version 300 es
precision highp float;
uniform vec4 uBox; uniform vec2 uHalf;
out vec2 vUv;
void main() {
  vUv = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec2 p = uBox.xy + vUv * uBox.zw;
  gl_Position = vec4(p.x / uHalf.x, -p.y / uHalf.y, 0.0, 1.0);
}`, `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uMap; uniform vec4 uBox, uView; uniform vec3 uInk, uSpot;
uniform float uPx, uDevelop, uFrame, uRound, uErase;
out vec4 color;
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float rows(float v, float gap, float weight) {
  float half_ = 0.5 * gap * uPx * weight * (1.0 + (hash(floor(v / gap) + uFrame) - 0.5) * 0.12);
  return clamp(half_ - abs(fract(v / gap) - 0.5) * gap * uPx + 0.5, 0.0, 1.0) * smoothstep(0.02, 0.10, weight);
}
void main() {
  vec2 q = vUv - 0.5, p = q * uBox.zw, rim = uBox.zw * 0.5 - abs(p);
  float mask = uRound > 0.5 ? 1.0 - smoothstep(uBox.z * 0.5 - 0.7, uBox.z * 0.5, length(p)) : smoothstep(0.0, 7.0, rim.x) * smoothstep(0.0, 7.0, rim.y);
  // it develops from the middle outwards, row by row
  float late = 0.6 * min(1.0, 2.0 * abs(q.y)) + 0.14 * hash(floor(p.y * 1.6));
  mask *= smoothstep(0.0, 0.26, uDevelop - late * 0.74 * step(uDevelop, 0.9999));
  if (uErase > 0.5) { color = vec4(0.0, 0.0, 0.0, mask); return; }

  vec2 plate = texture(uMap, uView.xy + vUv * uView.zw).rg;
  float deep = plate.r, gap = max(0.34, 3.5 / uPx);
  float across = p.y + 0.45 * sin(p.x * 0.12 + 1.0) + (0.5 - deep) * 0.7 * gap;
  float lines = rows(across, gap, pow(deep, 0.92) * 0.96);
  lines = max(lines, 0.85 * rows(p.y * 0.5 + p.x * 0.866, gap, max(0.0, deep - 0.6) * 1.9));
  float tone = mix(lines, deep, 0.34) * mask;
  color = vec4(mix(uInk, uSpot, plate.g * 0.85) * tone, tone);
}`],

  full: `#version 300 es
out vec2 vUv;
void main() { vec2 q = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUv = q; gl_Position = vec4(q * 2.0 - 1.0, 0.0, 1.0); }`,

  down: `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uMap; uniform vec2 uStep; out vec4 color;
void main() {
  color = 0.25 * (texture(uMap, vUv + uStep) + texture(uMap, vUv - uStep) + texture(uMap, vUv + vec2(uStep.x, -uStep.y)) + texture(uMap, vUv + vec2(-uStep.x, uStep.y)));
}`,

  up: `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uMap, uWide; uniform vec2 uStep; uniform float uShare; out vec4 color;
void main() {
  vec4 s = texture(uWide, vUv) * 4.0;
  for (int k = 0; k < 4; k++) { float a = float(k) * 1.5708 + 0.785; s += texture(uWide, vUv + vec2(cos(a), sin(a)) * uStep * 1.6) * 2.0; }
  color = mix(texture(uMap, vUv), s / 12.0, uShare);
}`,

  streak: `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uMap; uniform float uReach; out vec4 color;
void main() {
  vec4 s = vec4(0.0); float w = 0.0;
  for (int k = -12; k <= 12; k++) { float f = float(k) / 12.0, g = exp(-f * f * 2.6); s += texture(uMap, vUv + vec2(f * uReach, 0.0)) * g; w += g; }
  color = s / w;
}`,

  finish: `#version 300 es
precision highp float; in vec2 vUv;
uniform sampler2D uScene, uGlow, uStreak;
uniform vec2 uSize; uniform float uFrame, uOpen, uFringe, uFlash, uStir;
uniform vec3 uFrom, uTo; uniform vec2 uNights;
out vec4 color;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 c = vUv - 0.5, p = vUv * uSize;
  float far = dot(c, c);

  // the new paper opens from the line in the middle
  float lip = noise(vec2(p.x * 0.012, uFrame * 0.05)) * 0.05 * sin(uOpen * 3.1416);
  float opened = uOpen >= 1.0 ? 1.0 : 1.0 - smoothstep(-0.006, 0.006, abs(c.y) - uOpen * 0.53 - lip + 0.001);
  if (uOpen <= 0.0) opened = 0.0;
  float night = mix(uNights.x, uNights.y, opened);
  vec3 paper = mix(uFrom, uTo, opened);

  // fibres, and the faint waves printed into security paper
  float fibre = noise(p * vec2(0.02, 0.7)) * 0.6 + noise(p * vec2(0.5, 0.05) + 40.0) * 0.4 - 0.5;
  float print = sin((p.y + sin(p.x * 0.018) * 9.0 + sin(p.x * 0.005) * 22.0) * 1.05);
  paper += mix(0.026 * fibre + 0.0075 * print, 0.010 * fibre + 0.0045 * print, night);
  paper *= mix(1.0 - 0.7 * far * far - 0.12 * far, 1.35 - 1.7 * far, night);

  vec2 off = c * (0.0035 + far * 0.012) * uFringe;
  vec4 r = texture(uScene, vUv + off), g = texture(uScene, vUv), b = texture(uScene, vUv - off);
  vec3 ink = vec3(r.r, g.g, b.b), cover = vec3(r.a, g.a, b.a);

  vec4 glow = texture(uGlow, vUv), streak = texture(uStreak, vUv);
  float row = floor(p.y / 3.0);
  float raster = smoothstep(0.35, 0.95, noise(vec2(row * 0.37, uFrame * 0.21))) * (0.5 + 0.5 * step(1.0, mod(p.y, 3.0))) * mix(0.28, 1.0, uStir);

  vec3 day = paper * (1.0 - 0.20 * glow.a) * (1.0 - 0.42 * streak.a * raster);
  day = day * (1.0 - cover) + ink;
  vec3 dark = paper * (1.0 - cover) + ink + glow.rgb * 0.5 * (1.0 - 0.5 * cover) + streak.rgb * raster * 0.45;
  vec3 col = mix(day, dark, night);

  float grain = hash(p + fract(uFrame * 0.731) * 311.0) - 0.5;
  col += grain * mix(0.075, 0.055, night) * mix(0.6, 1.0, uStir);
  col = mix(col, mix(vec3(1.0), vec3(1.0, 0.95, 0.82), night), uFlash);
  color = vec4(col, 1.0);
}`,
};

class Stage {
  constructor(canvas, samples) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available');
    if (gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) < 2) throw new Error('vertex textures are not available');
    this.gl = gl; this.canvas = canvas; this.samples = samples;
    this.shapes = {}; this.night = 0;
    this.programs = {
      thread: this.program(...GLSL.thread), label: this.program(...GLSL.label), photo: this.program(...GLSL.photo),
      down: this.program(GLSL.full, GLSL.down), up: this.program(GLSL.full, GLSL.up),
      streak: this.program(GLSL.full, GLSL.streak), finish: this.program(GLSL.full, GLSL.finish),
    };
    gl.bindVertexArray(gl.createVertexArray());
    gl.disable(gl.DEPTH_TEST);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.dayTones = DAY.tones.map(rgb); this.nightTones = NIGHT.tones.map(rgb);
  }

  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + src.slice(0, 200));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  target(w, h) {
    const gl = this.gl, tex = gl.createTexture(), fbo = gl.createFramebuffer();
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.smooth(gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo, w, h };
  }
  smooth(filter) {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  resize(w, h) {
    const gl = this.gl;
    this.w = w; this.h = h;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2, 2560 / w);
    this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
    this.tall = h > w * 1.05;
    this.unit = this.tall ? Math.min(w / 90, h / 150) : Math.min(w / 160, h / 90);
    this.half = [w / 2 / this.unit, h / 2 / this.unit];
    if (this.targets) Object.values(this.targets).flat().forEach(t => { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); });
    const [W, H] = [this.canvas.width, this.canvas.height];
    this.targets = {
      scene: this.target(W, H),
      down: [2, 4, 8, 16, 32].map(d => this.target(W / d, H / d)),
      up: [2, 4, 8, 16].map(d => this.target(W / d, H / d)),
      streak: [this.target(W / 4, H / 2), this.target(W / 4, H / 2)],
    };
  }

  setShapes(all) {
    const gl = this.gl;
    Object.values(this.shapes).forEach(t => gl.deleteTexture(t));
    this.shapes = {};
    for (const [name, data] of Object.entries(all)) {
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, this.samples, LINES, 0, gl.RGBA, gl.FLOAT, data);
      this.smooth(gl.NEAREST);
      this.shapes[name] = tex;
    }
  }

  // Draws words into a texture. Sizes are design units.
  word(text, { size, font, weight = 400, fit = Infinity, wrap = 0, align = 'start', leading = 1.3 }, dir) {
    const gl = this.gl, c = this.pen ||= document.createElement('canvas'), g = c.getContext('2d');
    let lines = text.split('\n');
    const setFont = px => { g.font = `${weight} ${px}px ${font}`; g.direction = dir < 0 ? 'rtl' : 'ltr'; };
    setFont(100);
    if (wrap) lines = lines.flatMap(l => l.split(' ').reduce((rows, w) => {
      const longer = rows.length ? `${rows[rows.length - 1]} ${w}` : w;
      if (rows.length && g.measureText(longer).width / 100 * size > wrap) rows.push(w); else rows[Math.max(0, rows.length - 1)] = longer;
      return rows;
    }, []));
    const widest = Math.max(...lines.map(l => g.measureText(l).width)) / 100;
    size = Math.min(size, fit / widest);
    const k = this.unit * this.dpr, px = size * k, pad = size * 0.5;
    const w = widest * size + pad * 2, h = (lines.length * leading) * size + pad * 2;
    c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    setFont(px); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
    g.textAlign = align === 'center' ? 'center' : dir < 0 ? 'right' : 'left';
    const x = align === 'center' ? c.width / 2 : dir < 0 ? c.width - pad * k : pad * k;
    lines.forEach((l, i) => g.fillText(l, x, (pad + size * (leading * (i + 0.5) + 0.33)) * k));
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c);
    this.smooth(gl.LINEAR);
    return { tex, w, h, pad, size };
  }
  forget(word) { this.gl.deleteTexture(word.tex); }

  bind(unit, tex, where) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(where, unit); }
  into(t) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null); gl.viewport(0, 0, t ? t.w : this.canvas.width, t ? t.h : this.canvas.height); }

  // from and to: the paper that leaves and the one that opens over it; night: the one that counts for the portraits
  begin(from, to, open, night) {
    const gl = this.gl;
    this.open = open; this.old = from ? this.nightTones : this.dayTones; this.fresh = to ? this.nightTones : this.dayTones;
    this.tones = this.dayTones.map((d, i) => d.map((v, n) => lerp(v, this.nightTones[i][n], night)));
    this.into(this.targets.scene);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  thread(s) {
    const gl = this.gl, { p, u } = this.programs.thread;
    gl.useProgram(p);
    this.bind(0, this.shapes[s.a.shape], u.uA); this.bind(1, this.shapes[s.b.shape], u.uB);
    gl.uniform4fv(u.uPA, s.a.place); gl.uniform4fv(u.uPB, s.b.place);
    gl.uniform2f(u.uFlip, s.a.flip, s.b.flip);
    gl.uniform4fv(u.uWA, s.a.swell); gl.uniform4fv(u.uWB, s.b.swell);
    gl.uniform4f(u.uWindow, s.a.window[0], s.a.window[1], s.b.window[0], s.b.window[1]);
    gl.uniform4fv(u.uPulse, s.pulse);
    gl.uniform1f(u.uMix, s.mix); gl.uniform1f(u.uTime, s.time); gl.uniform1f(u.uFrame, s.frame % 61);
    gl.uniform1f(u.uBoil, s.boil); gl.uniform1f(u.uPx, this.unit * this.dpr); gl.uniform1f(u.uSwirl, s.swirl); gl.uniform1f(u.uOpacity, s.opacity);
    gl.uniform2fv(u.uHalf, this.half); gl.uniform2i(u.uDim, this.samples, LINES);
    gl.uniform3fv(u.uTones, this.old.flat()); gl.uniform3fv(u.uTonesB, this.fresh.flat()); gl.uniform1f(u.uOpen, this.open); gl.uniform4fv(u.uRing, s.ring);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, this.samples * 2, LINES);
  }

  label(l) {
    const gl = this.gl, { p, u } = this.programs.label;
    gl.useProgram(p);
    this.bind(0, l.word.tex, u.uMap);
    gl.uniform4f(u.uBox, l.x, l.y, l.word.w * l.scale, l.word.h * l.scale);
    gl.uniform2fv(u.uHalf, this.half);
    gl.uniform1f(u.uPad, l.blur + Math.abs(l.motion[0]) / 2 + Math.abs(l.motion[1]) / 2);
    gl.uniform3fv(u.uColor, this.old[l.tone]); gl.uniform3fv(u.uColorB, this.fresh[l.tone]); gl.uniform1f(u.uOpen, this.open); gl.uniform1f(u.uTall, this.canvas.height); gl.uniform2fv(u.uMotion, l.motion);
    gl.uniform1f(u.uBlur, l.blur); gl.uniform1f(u.uWipe, l.wipe); gl.uniform1f(u.uDir, l.dir);
    gl.uniform1f(u.uOpacity, l.opacity); gl.uniform1f(u.uSeed, l.seed);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  setPhotos(plates) {
    const gl = this.gl; Object.values(this.photos || {}).forEach(t => gl.deleteTexture(t)); this.photos = {};
    for (const [name, plate] of Object.entries(plates)) {
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, plate.width, plate.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, plate.pixels);
      this.smooth(gl.LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      this.photos[name] = tex;
    }
  }
  // x and y are the middle; develop runs from 0, nothing, to 1, all of it; view is the part of the picture that is shown
  photo({ name, x, y, w, h, develop, frame, round = false, spot = TONE.brass, view = [0, 0, 1, 1] }) {
    const gl = this.gl, { p, u } = this.programs.photo;
    gl.useProgram(p);
    this.bind(0, this.photos[name], u.uMap);
    gl.uniform4f(u.uBox, x - w / 2, y - h / 2, w, h); gl.uniform4fv(u.uView, view); gl.uniform2fv(u.uHalf, this.half);
    gl.uniform3fv(u.uInk, this.tones[TONE.ink]); gl.uniform3fv(u.uSpot, this.tones[spot]);
    gl.uniform1f(u.uPx, this.unit * this.dpr); gl.uniform1f(u.uDevelop, develop); gl.uniform1f(u.uFrame, frame % 61); gl.uniform1f(u.uRound, Number(round));
    // first take away the coarse lines underneath, then print
    gl.uniform1f(u.uErase, 1); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.uniform1f(u.uErase, 0); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  finish({ frame, from, to, open, fringe, flash, stir }) {
    const gl = this.gl, T = this.targets, tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);

    let { p, u } = this.programs.down; gl.useProgram(p);
    T.down.reduce((src, dst) => {
      this.into(dst); this.bind(0, src.tex, u.uMap); gl.uniform2f(u.uStep, 0.5 / src.w * 1.5, 0.5 / src.h * 1.5); tri(); return dst;
    }, T.scene);

    ({ p, u } = this.programs.up); gl.useProgram(p);
    let wide = T.down[4];
    for (let i = 3; i >= 0; i--) {
      this.into(T.up[i]); this.bind(0, T.down[i].tex, u.uMap); this.bind(1, wide.tex, u.uWide);
      gl.uniform2f(u.uStep, 1 / wide.w, 1 / wide.h); gl.uniform1f(u.uShare, [0.72, 0.6, 0.55, 0.5][i]); tri(); wide = T.up[i];
    }

    ({ p, u } = this.programs.streak); gl.useProgram(p);
    this.into(T.streak[0]); this.bind(0, T.down[1].tex, u.uMap); gl.uniform1f(u.uReach, 0.05); tri();
    this.into(T.streak[1]); this.bind(0, T.streak[0].tex, u.uMap); gl.uniform1f(u.uReach, 0.19); tri();

    ({ p, u } = this.programs.finish); gl.useProgram(p);
    this.into(null);
    this.bind(0, T.scene.tex, u.uScene); this.bind(1, T.up[0].tex, u.uGlow); this.bind(2, T.streak[1].tex, u.uStreak);
    gl.uniform2f(u.uSize, this.w, this.h); gl.uniform1f(u.uFrame, frame % 997); gl.uniform1f(u.uOpen, open);
    gl.uniform1f(u.uFringe, fringe); gl.uniform1f(u.uFlash, flash); gl.uniform1f(u.uStir, stir);
    gl.uniform3fv(u.uFrom, (from ? NIGHT : DAY).paper); gl.uniform3fv(u.uTo, (to ? NIGHT : DAY).paper); gl.uniform2f(u.uNights, from, to);
    tri();
  }
}
