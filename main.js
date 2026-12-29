'use strict';
// The score: what the lines are, what the words say, and when. Time is counted in screens scrolled.

(() => {
  const root = document.documentElement, $ = id => document.getElementById(id);
  const FONTS = { display: '"El Messiri"', latin: 'Gloock', body: '"Readex Pro"' };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // how each picture is printed: by day or by night, as a drawing or a photograph, and in which second colour
  const PRINTS = {
    portrait: { spot: 'warm', ink: 'brass' }, qassim: { spot: 'warm', ink: 'clay' }, riyadh: { spot: 'warm', ink: 'brass', night: true }, hands: { spot: 'olive', ink: 'olive', night: true, drawing: true },
    reader: { spot: 'olive', ink: 'olive', drawing: true }, learningArt: { spot: 'olive', ink: 'olive', drawing: true }, learning: { spot: 'warm', ink: 'clay' }, journal: { spot: 'olive', ink: 'olive', drawing: true },
  };

  let stage, d = mergeContent({}), words = [], T = {}, END = 1, NIGHTS = [], SCENES = [], CHAPTERS = [], art, plates = {}, track = [], labels = [];
  let S = 0, speed = 0, time = 0, last = 0, intro = 0, wait = 0.7, stamped = 0, stir = 1, begun = false, section = '';
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 }, D = -1;

  const inOut = x => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const out = x => 1 - Math.pow(1 - clamp(x), 3);

  // when each part holds still; between two parts the lines turn from one into the other
  function plan() {
    // «نتعلم، نكبر، ونكتشف.» is engraved word by word, as long as it stays a few short words
    const parts = d.worldText.split(/[،,.؛\n]+/).map(w => w.trim()).filter(Boolean);
    words = parts.length && parts.length < 5 && parts.every(w => w.length < 13) ? parts : [d.worldTitle.trim() || d.name];
    let s = 0; T = {};
    const hold = (name, gap, length) => { s += gap; T[name] = [s, s + length]; s += length; };
    hold('name', 0, 0.25); hold('flow', 0.5, 1.1);
    hold('map', 0.55, 0.35); hold('qassim', 0.5, 0.55); hold('dusk', 0.35, 0.1); hold('riyadh', 0.5, 0.75);
    hold('hands', 0.55, 0.5); hold('ripple', 0.5, 0.55); hold('dawn', 0.35, 0.1);
    hold('reader', 0.5, 0.65); hold('trees', 0.5, 1.25); hold('dusk2', 0.35, 0.1);
    words.forEach((_, i) => hold(`word${i}`, i ? 0.24 : 0.5, 0.3)); hold('emblems', 0.5, 0.8); hold('dawn2', 0.35, 0.1);
    hold('library', 0.5, 0.75); hold('store', 0.5, 0.6); hold('journal', 0.5, 0.8); hold('dusk3', 0.35, 0.1);
    hold('end', 0.5, 1.45); END = T.end[0] + 0.45;
    NIGHTS = [[T.dusk[0], 1], [T.dawn[0], 0], [T.dusk2[0], 1], [T.dawn2[0], 0], [T.dusk3[0], 1]];
    // where each piece of the sound begins
    SCENES = [[0, 'open'], [0.45, 'waves'], [T.map[0] - 0.3, 'map'], [T.dusk[0] + 0.05, 'riyadh'], [T.hands[0] - 0.3, 'hands'], [T.ripple[0] - 0.25, 'ripple'], [T.dawn[0] + 0.05, 'reader'],
      [T.trees[0] - 0.3, 'trees'], [T.dusk2[0] + 0.05, 'words'], [T.emblems[0] - 0.3, 'emblems'], [T.dawn2[0] + 0.05, 'library'], [T.store[0] - 0.3, 'store'], [T.journal[0] - 0.3, 'journal'],
      [T.dusk3[0] + 0.05, 'end'], [END + 0.01, 'end']];
    // the names of the sections are also what the studio counts
    CHAPTERS = [['s0', 'البداية', 0, 0], ['s1', 'الجذور', T.map[0] - 0.3, T.map[0] + 0.1], ['s2', 'التفاصيل', T.hands[0] - 0.3, T.hands[0] + 0.2], ['s3', 'الأمومة', T.reader[0] - 0.3, T.reader[0] + 0.2],
      ['s4', 'اهتماماتي', T.word0[0] - 0.3, T.emblems[0] + 0.3], ['s5', 'المكتبة', T.library[0] - 0.3, T.library[0] + 0.25], ['s6', 'المدونة', T.journal[0] - 0.3, T.journal[0] + 0.25], ['s7', 'التواصل', T.end[0] - 0.3, END]];
  }

  /* ---------- the lines ---------- */

  // the flower of the beginning opens into the frame of the portrait
  const introPlace = () => {
    const tall = stage.tall, k = inOut(intro / 0.62), from = [0, 0, tall ? 0.98 : 0.92], to = tall ? [0, -stage.half[1] * 0.3, 1] : [-38 * D, 0, 1];
    return [lerp(from[0], to[0], k), lerp(from[1], to[1], k), lerp(from[2], to[2], k) * (1 + 0.05 * Math.sin(k * Math.PI)), time * 0.045 + k * 2 * D + S * 0.5 * D];
  };

  function buildTrack() {
    const all = [0, 1.01], none = [0, 0.05, 0, 0], tall = stage.tall, floor = () => [mouse.sx, mouse.sy, 1, 0];
    const still = (shape, when, extra = {}) => ({ shape, from: when[0], to: when[1], flip: D, swell: none, window: () => all, place: floor, ...extra });
    track = [
      still('frame', [-1, T.name[1]], { flip: 1, place: introPlace }),
      still('waves', T.flow, { swell: [tall ? 3.6 : 3, 0.05, 0.6, 3.1], place: () => [mouse.sx * 1.5, mouse.sy, 1, 0] }),
      still('map', T.map), still('qassim', T.qassim), still('line', T.dusk), still('riyadh', T.riyadh),
      still('hands', T.hands), still('ripple', T.ripple, { swell: [0.35, 0.09, 0.9, 2] }), still('line', T.dawn),
      still('reader', T.reader),
      // the trees grow with the reader's hand
      still('trees', T.trees, { window: s => [0, lerp(0.14, 1.01, smooth(T.trees[0] - 0.3, T.trees[0] + 0.75, s))], swell: [0.3, 0.08, 0.7, 1] }),
      still('line', T.dusk2),
      ...words.map((_, i) => still(`word${i}`, T[`word${i}`], { swell: [0.4, 0.07, 0.8, 1.5], place: () => [mouse.sx * 1.2, 4 + mouse.sy, 1, 0] })),
      still('emblems', T.emblems), still('line', T.dawn2),
      still('learningArt', T.library), still('learning', T.store), still('journal', T.journal), still('line', T.dusk3),
      still('flower', T.end, { flip: 1, place: () => [art.seal.x * D + mouse.sx * 1.4, art.seal.y + mouse.sy + Math.sin(time * 0.8) * 0.4, art.seal.k, time * 0.05] }),
    ];
  }

  const during = (when, s, before = 0.3, after = 0.2) => smooth(when[0] - before, when[0], s) * (1 - smooth(when[1], when[1] + after, s));

  function threadAt(s) {
    let i = track.findIndex(k => s <= k.to);
    if (i < 0) i = track.length - 1;
    let a = track[i], b = a, mix = 0;
    if (s < a.from) { b = a; a = track[i - 1]; mix = (s - a.to) / (b.from - a.to); }
    if (intro < 0.66 && i === 0) { a = { ...track[0], shape: 'flower' }; b = track[0]; mix = clamp(intro / 0.66); }
    const freeze = k => ({ shape: k.shape, place: k.place(s), flip: k.flip, swell: k.swell, window: k.window(s) });
    // light runs up the trees, and a wave of it leaves Al-Qassim and the drop in the water
    const sap = during(T.trees, s), roots = during(T.map, s, 0.12), water = during(T.ripple, s, 0.15), [x, y] = water > 0 ? [art.drop[0], art.drop[1]] : art.home;
    return {
      a: freeze(a), b: freeze(b), mix, time, frame: Math.floor(time * 12), boil: calm ? 0 : 1, opacity: 1, ring: [x + mouse.sx, y + mouse.sy, time / 2.8 % 1, calm ? 0 : Math.max(roots, water)],
      swirl: calm ? 0 : 0.34, pulse: sap > 0 && !calm ? [sap * 0.7, 0.13, 1, 0] : [0, 0, 1, 0],
    };
  }

  /* ---------- the words ---------- */

  function buildLabels() {
    labels.forEach(l => stage.forget(l.word)); labels = [];
    const tall = stage.tall, [hw, hh] = stage.half, u = stage.unit, pick = (wide, high) => tall ? high : wide, start = pick('start', 'center'), edge = pick(-70, 0);
    const title = { font: FONTS.display, weight: 700, leading: 1.36 }, body = { font: FONTS.body, weight: 400, leading: 1.72 }, high = id => $(id).hidden ? 0 : $(id).offsetHeight / u;
    // when: [[starts to come, is there], [starts to go, is gone]], or 'intro' with its moment and the way out
    const put = (word, x, y, look, when) => {
      const opening = when[0] === 'intro';
      labels.push({ word, look, x, y, in: when[0], out: opening ? when.slice(1) : when[1] || [99, 100], tone: look.tone ?? TONE.ink, seed: labels.length * 3.7 });
    };
    const add = (text, at, look, when) => {
      if (!text.trim()) return;
      look = { align: 'center', ...look };
      put(stage.word(text, look, D), at[0], at[1], look, when);
    };
    // texts that hang under one another, however long the studio makes them. more is the room that a button under them needs
    const column = (x, y, items, { middle = false, more = 0 } = {}) => {
      const rows = items.filter(i => i.text.trim()).map(i => { const look = { align: start, ...i.look }, word = stage.word(i.text, look, D); return { ...i, look, word, h: word.h - 2 * word.pad }; });
      const total = rows.reduce((sum, r, i) => sum + r.h + (i ? r.gap ?? 3 : 0), 0) + more;
      let at = middle ? y - total / 2 : y;
      rows.forEach((r, i) => { if (i) at += r.gap ?? 3; put(r.word, x, at + r.h / 2, r.look, r.when); at += r.h; });
      return at;
    };
    // a sentence of short parts is broken where it breathes, and any other one wherever it has to be
    const phrase = (text, look) => { const parts = text.replace(/([،؛:.])\s+/g, '$1\n'); return parts.split('\n').every(p => p.length < 24) ? { text: parts, look: { ...look, wrap: 0, fit: look.wrap } } : { text, look: { ...look, size: look.size * 0.76 } }; };
    const show = ([a, b], late = 0, gone = 0.18) => [[a - 0.24 + late, a + late], [b, b + gone]];
    const under = p => p.y + p.h / 2 + 7;

    // opening
    const ny = pick(-7, hh * 0.3);
    add(d.name, pick([4, ny], [0, ny]), { ...title, size: 25, fit: pick(Math.min(74, hw - 8), 80), align: start }, ['intro', 0.42, 0.35, 0.72]);
    add(d.tagline, pick([4, 12], [0, ny + 17]), { ...title, weight: 500, size: pick(7.4, 7), fit: pick(Math.min(74, hw - 8), 80), align: start, tone: TONE.olive }, ['intro', 0.56, 0.3, 0.66]);
    add(d.startAction, pick([4, 27], [0, hh - 20]), { ...body, size: pick(3.7, 4.3), fit: 70, align: start, tone: TONE.clay }, ['intro', 0.76, 0.1, 0.4]);

    // who I am: the first sentence, then the rest of them
    const [f0, f1] = T.flow, cut = d.intro.search(/[.؟!]\s/), first = cut > 0 ? d.intro.slice(0, cut + 1) : d.intro, rest = cut > 0 ? d.intro.slice(cut + 2) : '';
    const flow = { ...title, size: pick(11.5, 9.6), wrap: pick(126, 76), fit: pick(130, 82) }, half = (f0 + f1) / 2;
    add(first, [0, 0], flow, [[f0 - 0.18, f0 + 0.04], rest ? [half - 0.08, half] : [f1, f1 + 0.18]]);
    if (rest) add(rest, [0, 0], { ...flow, size: pick(9.4, 8.6) }, [[half - 0.04, half + 0.1], [f1, f1 + 0.18]]);

    // where I come from, and where I live
    const roots = pick([-70, -2], [0, hh * 0.32]);
    add(d.origin, roots, { ...title, size: pick(13, 13), fit: pick(41, 80), align: start }, [[T.map[0] - 0.24, T.map[0]], [T.qassim[1], T.qassim[1] + 0.18]]);
    column(pick(-70, 0), tall ? under(art.pics.riyadh) : 0, [
      { text: d.residence, look: { ...title, size: pick(13, 11), fit: pick(72, 82) }, when: show(T.riyadh) },
      { text: d.originText, look: { ...body, size: pick(4.1, 4.3), wrap: pick(62, 78) }, when: show(T.riyadh, 0.16), gap: 3 },
    ], { middle: !tall });

    // one small moment
    const hx = pick(-70, 0);
    column(hx, tall ? under(art.pics.hands) : 0, [
      { text: d.handsHeading, look: { ...title, size: pick(18, 15), fit: pick(58, 80) }, when: show(T.hands) },
      { text: d.handsSmall, look: { ...title, size: pick(18, 15), fit: pick(58, 80), tone: TONE.brass }, when: show(T.hands, 0.14), gap: 0 },
    ], { middle: !tall });
    add(d.handsText, [0, pick(-21, -hh * 0.28)], { ...title, size: pick(14, 12), fit: pick(130, 82), wrap: pick(130, 76) }, show(T.ripple));

    // the story
    column(edge, tall ? under(art.pics.reader) : 0, [{ ...phrase(d.storyHeading, { ...title, size: pick(12, 11), wrap: pick(60, 78) }), when: show(T.reader) }], { middle: !tall });
    column(edge, tall ? art.grove[0].g + 8 : -3, [{ text: d.storyText, look: { ...body, size: pick(4, 4.15), wrap: pick(59, 80) }, when: show(T.trees, 0.15) }], { middle: !tall });

    // my world: its name stays while the words and then the four drawings pass under it
    const lastWord = T[`word${words.length - 1}`], e = art.emblems, wide = pick(33, 40);
    add(d.worldTitle, [0, pick(-35.5, -hh + 19)], { ...title, size: pick(9.4, 9), fit: 80, tone: TONE.brass }, [[T.word0[0] - 0.24, T.word0[0]], [T.emblems[1], T.emblems[1] + 0.18]]);
    d.interests.forEach((it, i) => {
      const [x, y] = e.spots[i], late = i * 0.06, when = [[T.emblems[0] - 0.16 + late, T.emblems[0] + 0.04 + late], [T.emblems[1], T.emblems[1] + 0.18]];
      column(x, y + e.R + 3.5, [
        { text: it.title, look: { ...title, align: 'center', size: pick(5.9, 5.9), fit: wide, tone: e.tones[i] }, when },
        { text: it.text, look: { ...body, align: 'center', size: pick(3.3, 3.7), wrap: wide, leading: 1.6 }, when, gap: 1.2 },
      ]);
    });

    // the library, the shop and the journal. The buttons under the words belong to the page, not to the canvas
    const shelf = (name, pic, button, rows) => {
      const more = high(button) ? high(button) + 6 : 0;
      const at = column(edge, tall ? under(art.pics[pic]) : 0, rows.map((r, i) => ({ gap: 3, ...r, when: show(T[name], i * 0.12) })), { middle: !tall, more });
      root.style.setProperty(`--${name}-y`, at + 6);
    };
    const heading = text => ({ text, look: { ...title, size: pick(12.4, 11), fit: pick(64, 82) } }), say = (text, w = 58) => ({ text, look: { ...body, size: pick(4.1, 4.3), wrap: pick(w, 78) } });
    shelf('library', 'learningArt', 'to-library', [heading(d.libraryTitle), say(d.libraryText)]);
    const s1 = 41;
    { const more = high('to-store') ? high('to-store') + 6 : 0, at = column(edge, tall ? under(art.pics.learning) + 4 : 0, [
      { text: d.storeTitle, look: { ...title, size: pick(12, 12), fit: pick(s1, 80) }, when: show(T.store) }, { text: d.storeText, look: { ...body, size: pick(4, 4.4), wrap: pick(s1, 76) }, when: show(T.store, 0.12) },
    ], { middle: !tall, more }); root.style.setProperty('--store-y', at + 6); }
    shelf('journal', 'journal', 'posts', [heading(d.journalTitle), say(d.journalText), ...(d.blogs.length ? [] : [{ text: 'قريبًا، تبدأ هنا تدويناتي.', look: { ...body, size: pick(3.7, 4), fit: 74, tone: TONE.clay } }])]);

    // the end
    const { seal } = art, block = high('end'), way = [[T.end[0] - 0.22, T.end[0] + 0.05], [99, 100]];
    add('MK', [seal.x, seal.y], { font: FONTS.latin, weight: 400, size: 8.6 * seal.k, tone: TONE.brass }, way);
    const y = column(edge, tall ? seal.y + 30 * seal.k + 3 : 1, [{ text: d.collabTitle, look: { ...title, size: pick(12.4, 10), wrap: pick(76, 80) }, when: way }], { middle: !tall, more: block + 3 });
    root.style.setProperty('--end-y', y + 3);
  }

  function drawLabels(s) {
    const frame = Math.floor(time * 12);
    for (const l of labels) {
      let came, gone;
      if (l.in === 'intro') { const [at, from, to] = l.out; came = clamp((intro - at) / 0.22); gone = smooth(from, to, s); }
      else { came = clamp((s - l.in[0]) / (l.in[1] - l.in[0])); gone = clamp((s - l.out[0]) / (l.out[1] - l.out[0])); }
      if (came <= 0 || gone >= 1) { l.was = null; continue; }
      const { w, h, pad } = l.word;
      let x = l.x * D, y = l.y - h / 2 + (1 - out(came)) * 2.4 - gone * gone * 3;
      if (l.look.align === 'center') x -= w / 2; else x += D > 0 ? -pad : pad - w;
      const motion = l.was && !calm ? [x, y].map((v, i) => clamp((v - l.was[i]) * 0.8, -7, 7)) : [0, 0];
      l.was = [x, y];
      stage.label({
        word: l.word, x, y, scale: 1, tone: l.tone, motion, dir: D, seed: l.seed + frame % 9,
        blur: calm ? 0 : (1 - out(came)) * 1.7 + gone * 2.4, wipe: calm ? 1 : out(came), opacity: (calm ? came : smooth(0, 0.5, came)) * (1 - gone),
      });
    }
  }

  /* ---------- the pictures ---------- */

  function drawPictures(s) {
    const frame = Math.floor(time * 12), mine = smooth(0.5, 0.92, intro) * (1 - smooth(T.name[1], T.name[1] + 0.3, s));
    if (mine > 0) {
      const p = introPlace(), size = 48.4 * p[2], plate = plates.portrait, r = plate.width / plate.height;
      stage.photo({ name: 'portrait', x: p[0], y: p[1], w: size, h: size, develop: mine, frame, round: true, view: r < 1 ? [0, (1 - r) / 2, 1, r] : [(1 - 1 / r) / 2, 0, 1 / r, 1] });
    }
    for (const p of Object.values(art.pics)) {
      const [a, b] = T[p.name === 'learningArt' ? 'library' : p.name === 'learning' ? 'store' : p.name];
      const develop = smooth(a - 0.22, a + 0.06, s) * (1 - smooth(b, b + 0.24, s));
      if (develop > 0) stage.photo({ name: p.name, x: p.x * D + mouse.sx, y: p.y + mouse.sy, w: p.w, h: p.h, develop, frame, spot: TONE[PRINTS[p.name].ink] });
    }
  }

  /* ---------- the page around the canvas ---------- */

  const el = (tag, text, props = {}) => { const e = Object.assign(document.createElement(tag), props); if (text != null) e.textContent = text; return e; };
  const nameSound = () => { const say = Sound.on ? 'إيقاف الصوت' : 'تشغيل الصوت'; $('sound').setAttribute('aria-label', say); $('sound').title = say; $('sound').setAttribute('aria-pressed', String(Sound.on)); };

  function link(id, url, text) { const a = $(id), safe = safeLink(url); a.hidden = !safe || !text.trim(); if (safe) a.href = safe; a.querySelector('span').textContent = text; }

  function fillPage() {
    document.title = `${d.name} | نربّي وننمو`;
    link('to-library', d.libraryUrl, d.libraryAction); link('to-store', d.storeUrl, d.storeTitle);

    // the contact card
    $('collab-text').textContent = d.collabText;
    const email = safeEmail(d.contactEmail), phone = normalizePhone(d.contactPhone);
    $('email-link').hidden = !email; $('email-link').querySelector('span').textContent = d.collabAction;
    if (email) { $('email-link').href = 'mailto:' + email; $('email-address').textContent = email; }
    $('email-address').hidden = !email; $('phone-row').hidden = !phone;
    if (phone) {
      $('phone-link').href = 'tel:' + phone; $('whatsapp-link').href = 'https://wa.me/' + phone.slice(1);
      $('phone-number').textContent = phone.startsWith('+966') && phone.length === 13 ? `${phone.slice(0, 4)} ${phone.slice(4, 6)} ${phone.slice(6, 9)} ${phone.slice(9)}` : phone;
    }
    $('socials').replaceChildren(...d.social.filter(s => s.label && safeLink(s.url)).map(s => el('a', s.label, { href: safeLink(s.url), target: '_blank', rel: 'noopener noreferrer' })));
    $('again').textContent = d.againAction || 'إعادة الرحلة';
    $('offline').hidden = !d.offline;

    // the journal
    $('posts').hidden = !d.blogs.length;
    $('posts').replaceChildren(...d.blogs.map(b => {
      const post = el('button', null, { type: 'button', className: 'post-entry' });
      post.append(el('strong', b.title), el('span', b.summary || (b.body.length > 100 ? b.body.slice(0, 100) + '…' : b.body)));
      post.onclick = () => { $('article-title').textContent = b.title; $('article-body').textContent = b.body; $('article').showModal(); };
      return post;
    }));

    $('chapters').replaceChildren(...CHAPTERS.map(([id, name, , at]) => { const b = el('button', name, { type: 'button' }); b.onclick = () => { menu(false); jump(id, at); }; return b; }));

    // the same story as plain text, for screen readers, search engines and browsers without WebGL
    const picture = (name, alt) => root.classList.contains('plain') ? el('img', null, { src: safeImage(d.images[name]) || DEFAULTS.images[name], alt }) : '';
    const parts = {
      s0: [0, el('h1', d.name), el('p', d.tagline), el('p', d.intro), picture('portrait', 'أم تمسك بيد طفلها')],
      s1: [T.map[0], el('h2', `${d.origin} ${d.residence}`), el('p', d.originText), picture('qassim', 'بيت طيني ونخيل في القصيم')],
      s2: [T.hands[0], el('h2', `${d.handsHeading} ${d.handsSmall}`), el('p', d.handsText), picture('hands', 'يد أم تمسك بيد طفلها')],
      s3: [T.reader[0], el('h2', d.storyHeading), el('p', d.storyText), picture('reader', 'أم وطفلتها تقرآن كتابًا')],
      s4: [T.word0[0], el('h2', d.worldTitle), el('p', d.worldText), (() => { const u = el('ul'); u.append(...d.interests.map(i => el('li', `${i.title}: ${i.text}`))); return u; })()],
      s5: [T.library[0], el('h2', d.libraryTitle), el('p', d.libraryText), el('h2', d.storeTitle), el('p', d.storeText)],
      s6: [T.journal[0], el('h2', d.journalTitle), el('p', d.journalText)],
      s7: [T.end[0], el('h2', d.collabTitle)],
    };
    $('story').replaceChildren(...Object.entries(parts).map(([id, [at, ...nodes]]) => { const s = el('section', null, { id }); s.style.setProperty('--at', at); s.append(...nodes); return s; }));
  }

  function build() {
    const [hw, hh] = stage.half;
    root.classList.toggle('tall', stage.tall); root.style.setProperty('--u', `${stage.unit}px`); root.style.setProperty('--len', END);
    art = buildShapes({ hw, hh, tall: stage.tall, dir: D, words, fonts: FONTS, samples: stage.samples, plates });
    stage.setShapes(art.data); buildTrack(); buildLabels();
  }

  let sizeW = 0, sizeH = 0;
  function measure(force) {
    const w = root.clientWidth, h = stage.canvas.clientHeight || innerHeight;
    if (!w || !h || (!force && w === sizeW && h === sizeH)) return;
    const keep = sizeH ? scrollY / sizeH : 0;
    sizeW = w; sizeH = h; stage.resize(w, h); build();
    if (keep) scrollTo(0, keep * h);
  }

  function menu(open) { $('chapters').hidden = !open; $('index').setAttribute('aria-expanded', String(open)); }
  function jump(id, at) { if (stage) scrollTo(0, at * sizeH); else $(id === 's7' ? 'end' : id).scrollIntoView(); }

  // which paper is showing, and how far the next one has opened from the middle line
  function nightAt(s) {
    let from = 0, to = 0, done = 1;
    for (const [at, value] of NIGHTS) { if (s < at) break; from = to; to = value; done = clamp((s - at) / 0.5); }
    return { from, to, done, open: calm ? Number(done > 0.5) : Math.pow(done, 1.7) };
  }

  function draw(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!calm) time += dt;
    const goal = clamp(scrollY / sizeH, 0, END), before = S;
    S = calm ? goal : S + (goal - S) * (1 - Math.exp(-dt / 0.09));
    if (Math.abs(goal - S) < 0.0003) S = goal;
    speed = lerp(speed, (S - before) / (dt || 1), 0.4);
    if (wait > 0 && !calm) wait -= dt; else if (intro < 1) intro = calm ? 1 : Math.min(1, intro + dt / 2.7);
    mouse.sx += (mouse.x - mouse.sx) * (1 - Math.exp(-dt / 0.35)); mouse.sy += (mouse.y - mouse.sy) * (1 - Math.exp(-dt / 0.35));

    const sky = nightAt(S), night = lerp(sky.from, sky.to, smooth(0, 0.35, sky.done)), thread = threadAt(S);
    // stir: how much is moving. The colour fringe, the streaks and the grain follow it and settle when the scene does
    const between = Math.sin(clamp(thread.mix) * Math.PI), moving = clamp(Math.abs(speed) * 1.5);
    const wish = calm ? 0 : clamp(Math.max(Math.abs(speed) * 0.3, between * (0.1 + 0.4 * moving), intro < 1 ? 0.5 * Math.sin(intro * Math.PI) : 0));
    stir += (wish - stir) * (1 - Math.exp(-dt / (wish > stir ? 0.07 : 0.3)));
    if (stir < 0.004) stir = 0;
    stage.begin(sky.from, sky.to, sky.open, night);
    stage.thread(thread); drawPictures(S); drawLabels(S);
    stage.finish({ frame: Math.floor(time * 12), from: sky.from, to: sky.to, open: sky.open, fringe: calm ? 0 : 0.05 + stir * 2, flash: 0, stir });

    const at = (name, on) => root.classList.toggle(name, on), inside = ([a, b]) => S > a - 0.06 && S < b + 0.05;
    at('night', (sky.done > 0.9 ? sky.to : sky.from) === 1); at('open', intro > 0.7);
    at('at-library', inside(T.library)); at('at-store', inside(T.store)); at('at-journal', inside(T.journal)); at('ended', S > T.end[0] - 0.12);
    if (S !== before) $('progress').style.transform = `scaleY(${(S / END).toFixed(4)})`;
    const chapter = CHAPTERS.filter(([, , from]) => S >= from).pop()[0];
    if (chapter !== section) { section = chapter; [...$('chapters').children].forEach((b, i) => b.setAttribute('aria-current', String(CHAPTERS[i][0] === chapter))); document.dispatchEvent(new CustomEvent('mk-section-change', { detail: chapter })); }
    hear(thread.mix);
  }

  // tells the sound where the story is; it works the same way in both directions
  function hear(mix) {
    const n = clamp(SCENES.findIndex(([at]) => S < at) - 1, 0, SCENES.length - 2), [from, scene] = SCENES[n], to = SCENES[n + 1][0];
    const passed = words.filter((_, i) => S >= T[`word${i}`][0]).length, shown = d.interests.filter((_, i) => S >= T.emblems[0] + i * 0.06).length;
    Sound.follow({ scene, q: clamp((S - from) / (to - from)), part: scene === 'words' ? passed - 1 : 0, speed, mix: clamp(mix) });
    const landed = passed + shown;
    // when somebody jumps over half the story, it does not all sound at once
    if (landed !== stamped && Math.abs(speed) < 7) { const back = landed < stamped, count = scene === 'words' ? passed : shown; Sound.land(scene, back ? count : count - 1, back); }
    stamped = landed;
  }

  function tick(now) {
    requestAnimationFrame(tick);
    const busy = clamp(scrollY / sizeH, 0, END) !== S || stir > 0.01 || intro < 1;
    // at rest the scene breathes at 24 drawings a second, that is enough and it saves the battery
    if (!busy && now - last < (calm ? 250 : 1000 / 24 - 4)) return;
    draw(now);
  }

  const load = src => new Promise((ok, no) => { const i = new Image(); if (/^https:/.test(src)) i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src; });
  async function print(name) {
    const max = Math.min(innerWidth, screen.width) < 700 ? 760 : 1040, own = DEFAULTS.images[name];
    // a picture that cannot be read, or that its site does not lend out, gives way to the original one
    try { return makePlate(await load(d.images[name]), PRINTS[name], max); } catch { return makePlate(await load(own), PRINTS[name], max); }
  }

  function wire() {
    $('index').onclick = () => menu($('chapters').hidden);
    document.addEventListener('click', e => { if (!e.target.closest('#chapters, #index')) menu(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('chapters').hidden) { menu(false); $('index').focus(); } });
    $('skip').onclick = () => jump('s7', END); $('again').onclick = () => jump('s0', 0);
    $('sound').onclick = () => { root.classList.toggle('loud', Sound.toggle()); nameSound(); Sound.chime(); };
    for (const b of document.querySelectorAll('dialog .close')) b.onclick = () => b.closest('dialog').close();
    document.addEventListener('visibilitychange', () => Sound.rest(document.hidden));
    nameSound();
  }

  async function begin() {
    history.scrollRestoration = 'manual'; scrollTo(0, 0); wire();
    const content = loadContent();
    try { stage = new Stage($('stage'), Math.min(innerWidth, screen.width) < 700 ? 400 : 512); }
    catch (e) {
      console.warn(e.message); root.classList.add('plain', 'open');
      d = await content; plan(); fillPage(); return;
    }
    const wanted = [['700', FONTS.display, 'موضي خالد نربّي'], ['500', FONTS.display, 'نربّي معًا'], ['400', FONTS.latin, 'MK'], ['400', FONTS.body, 'أشارك تجربتي'], ['600', FONTS.body, 'المكتبة']];
    const fonts = Promise.all(wanted.map(([w, f, t]) => document.fonts.load(`${w} 40px ${f}`, t))).catch(() => {});
    const late = Promise.race([fonts.then(() => false), new Promise(r => setTimeout(r, 4500, true))]);
    d = await content; plan(); fillPage();
    for (const [name, plate] of await Promise.all(Object.keys(PRINTS).map(async n => [n, await print(n)]))) plates[name] = plate;
    stage.setPhotos(plates);
    const slow = await late;
    measure(true);
    if (slow) fonts.then(() => build());

    addEventListener('resize', () => measure());
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || calm) return;
      mouse.x = (e.clientX / innerWidth - 0.5) * 2; mouse.y = (e.clientY / innerHeight - 0.5) * 2;
    }, { passive: true });
    stage.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); });

    root.classList.add('ready'); begun = true;
    const asked = CHAPTERS.find(([id]) => location.hash === '#' + id);
    if (asked && asked[3]) { wait = 0; intro = 1; root.classList.add('open'); jump(asked[0], asked[3]); }
    requestAnimationFrame(t => { last = t; tick(t); });
  }

  // for checking a moment of the story without scrolling to it
  window.MK = { get section() { return section; }, get plan() { return { T, END, begun }; }, show(s) { wait = 0; intro = 1; root.classList.add('open'); scrollTo(0, s * sizeH); S = clamp(s, 0, END); stir = 0; speed = 0; time += 0.3; last = performance.now(); draw(last); } };
  begin();
})();
