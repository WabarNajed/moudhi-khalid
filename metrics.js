'use strict';
// Anonymous counting for the studio's dashboard. The names of the events and sections are the ones admin.html reads.
(() => {
  const live = location.origin === 'https://wabarnajed.github.io' && /^\/moudhi-khalid\/(?:index\.html)?$/.test(location.pathname) && !new URLSearchParams(location.search).has('qa');
  const KEY = 'mk-site-metrics-optout-v1', SEEN = 'mk-site-seen-v1', refused = () => navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  const $ = id => document.getElementById(id);
  let on = live && !refused();
  try { if (localStorage.getItem(KEY) === '1') on = false; } catch { /* no storage */ }

  let session = null, returning = false, queue = [], last = performance.now(), seconds = 0, visible = !document.hidden, sending = false, started = false, lcp = 0;
  const seen = new Set(), STEPS = [15, 30, 60, 120, 180, 300, 600, 900];
  const device = innerWidth <= 760 ? 'mobile' : innerWidth <= 1050 ? 'tablet' : 'desktop', source = (() => {
    if (!document.referrer) return 'direct';
    try {
      const h = new URL(document.referrer).hostname.toLowerCase();
      if (/(^|\.)(google\.|bing\.|duckduckgo\.|yahoo\.)/.test(h)) return 'search';
      if (/(^|\.)(tiktok\.com|instagram\.com|snapchat\.com|youtube\.com|youtu\.be|facebook\.com|x\.com|twitter\.com|t\.co|linkedin\.com|reddit\.com)$/.test(h)) return 'social';
    } catch { /* unreadable */ }
    return 'external';
  })();
  const ms = v => Math.max(1, Math.min(120000, Math.round(v)));

  function markReturn() {
    try { const t = Number(localStorage.getItem(SEEN)); returning = t > 0 && Date.now() - t >= 0 && Date.now() - t < 30 * 864e5; localStorage.setItem(SEEN, String(Date.now())); } catch { /* no storage */ }
  }
  function add(event, detail, metric = 0) {
    if (!on || !session || seen.has(event + '|' + detail)) return;
    seen.add(event + '|' + detail); queue.push({ session_id: session, event, detail, metric, device, source, is_returning: returning });
  }
  async function flush() {
    if (!on || !queue.length || sending) return;
    const batch = queue.splice(0, 30); sending = true;
    try {
      await fetch(MK_SUPABASE_URL + '/rest/v1/mk_events', {
        method: 'POST', headers: { apikey: MK_PUBLISHABLE_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(batch), keepalive: true, signal: AbortSignal.timeout(8000),
      });
    } catch { /* counted next time */ } finally { sending = false; }
  }
  const view = id => { if (/^s[0-7]$/.test(id || '')) add('view', id); };
  function tick() {
    const now = performance.now();
    if (visible) seconds += Math.min(5, (now - last) / 1000);
    last = now;
    for (const t of STEPS) if (seconds >= t) add('engage', String(t), t);
    view(window.MK?.section); flush();
  }
  function perf() {
    try {
      const nav = performance.getEntriesByType('navigation')[0], fcp = performance.getEntriesByName('first-contentful-paint')[0];
      if (nav?.loadEventEnd > 0) add('perf', 'load', ms(nav.loadEventEnd));
      if (fcp) add('perf', 'fcp', ms(fcp.startTime));
    } catch { /* not measured here */ }
  }
  const largest = () => { if (lcp > 0) add('perf', 'lcp', ms(lcp)); };
  try { new PerformanceObserver(l => { for (const v of l.getEntries()) lcp = Math.max(lcp, v.startTime); }).observe({ type: 'largest-contentful-paint', buffered: true }); } catch { /* not measured here */ }

  function start() {
    if (!on || started) return;
    started = true; session = crypto.randomUUID(); markReturn(); add('visit', 'open'); last = performance.now(); tick(); setInterval(tick, 3000);
    if (document.readyState === 'complete') perf(); else addEventListener('load', () => setTimeout(perf), { once: true });
  }

  function showPrivacy() { $('privacy-status').textContent = on ? 'قياس الزيارات مفعّل.' : 'قياس الزيارات غير مفعّل.'; $('privacy-opt').textContent = on ? 'إيقاف القياس' : 'تفعيل القياس'; }
  $('privacy-open').addEventListener('click', () => { showPrivacy(); $('privacy').showModal(); });
  $('privacy-opt').addEventListener('click', () => {
    if (on) { on = false; queue = []; try { localStorage.setItem(KEY, '1'); localStorage.removeItem(SEEN); } catch { /* no storage */ } }
    else if (live && !refused()) {
      on = true; try { localStorage.removeItem(KEY); } catch { /* no storage */ }
      if (started) { last = performance.now(); visible = !document.hidden; } else start();
    }
    showPrivacy();
  });

  document.addEventListener('visibilitychange', () => { tick(); visible = !document.hidden; last = performance.now(); if (!visible) largest(); flush(); });
  addEventListener('pagehide', () => { largest(); perf(); tick(); flush(); });
  document.addEventListener('mk-section-change', e => view(e.detail));
  document.addEventListener('click', e => {
    const a = e.target.closest('a, button'); if (!a) return;
    const what = { 'email-link': 'email', 'phone-link': 'phone', 'whatsapp-link': 'whatsapp' }[a.id] || { libraryUrl: 'library', storeUrl: 'store' }[a.dataset.link]
      || (a.closest('#socials') ? 'social' : a.classList.contains('post-entry') ? 'blog' : null);
    if (what) { add('click', what); flush(); }
    largest();
  });
  start();
})();
