'use strict';
// النصوص الأصلية للموقع. ما يُنشر من لوحة الإدارة (admin.html) يحل محلها تلقائيًا.
// The original words of the site. Whatever is published from the studio (admin.html) takes their place.

const DEFAULTS = {
  name: 'موضي خالد', englishName: 'MOUDHI KHALID', tagline: 'نربّي أبناءنا وننمو معًا',
  intro: 'أمّ وصانعة محتوى. أهتم بالأمومة، والتربية الواعية، والقراءة وتطوير الذات.',
  origin: 'من القصيم', residence: 'وأعيش في الرياض', originText: 'هويتي سعودية، وأشارك تجاربي وأفكاري من قلب الحياة اليومية.',
  storyHeading: 'في كل لحظة صغيرة، حكاية كبيرة.',
  storyText: 'أشارك تجربتي في الأمومة والتربية الواعية، وأهتم بالقراءة وتطوير الذات. أسعى لأن تكون هذه المساحة مصدرًا للإلهام والمعرفة والأفكار العملية التي تساعدنا على النمو مع أبنائنا.',
  interests: [
    { title: 'الأمومة', text: 'لحظات وتجارب من حياة الأسرة.' },
    { title: 'التربية الواعية', text: 'أفكار عملية نجرّبها مع أطفالنا.' },
    { title: 'القراءة', text: 'نتأمل ونكتشف ونوسع مداركنا.' },
    { title: 'تطوير الذات', text: 'خطوات صغيرة نحو النمو.' },
  ],
  libraryTitle: 'مكتبتي التعليمية', libraryText: 'بطاقات تعليمية وأنشطة منزلية وأوراق عمل قابلة للتحميل والطباعة مجانًا.',
  libraryUrl: 'https://drive.google.com/file/d/1NMR9c_tQnIAe-CBtTw3MOu9rEXQBmWFP/view?usp=drivesdk',
  storeTitle: 'متجر WASN', storeText: 'تسوّقي معنا المنتجات التعليمية للأسرة.', storeUrl: 'https://wasnfamily.com/',
  collabTitle: 'لنصنع أثرًا معًا.',
  collabText: 'أرحّب بالتعاون مع العلامات التجارية والمشاريع التي تتوافق مع قيمي واهتمامات جمهوري. محتوى أصيل، أفكار إبداعية، وشراكات تقوم على الثقة.',
  contactEmail: 'Moodhikhalid2017@gmail.com', contactPhone: '+966566446307', contactTitle: 'خلّونا على تواصل.',
  handsHeading: 'كل لحظة', handsSmall: 'صغيرة', handsText: 'تترك أثرًا كبيرًا.',
  worldTitle: 'عالمي', worldText: 'نتعلم، نكبر، ونكتشف.',
  journalTitle: 'أدوّن', journalText: 'تأملات وأفكار عن الأمومة والتربية والنمو.',
  libraryAction: 'المكتبة المجانية', collabAction: 'للإعلانات والتعاون', startAction: 'اسحبي لتبدأ الحكاية', againAction: 'إعادة الرحلة',
  social: [
    { label: 'TikTok', handle: 'moodykhalid', url: 'https://www.tiktok.com/@moodykhalid?_r=1&_t=ZS-9CbeFdkEBR1' },
    { label: 'Snapchat', handle: 'سناب شات', url: 'https://www.snapchat.com/t/WrxM6U2y' },
    { label: 'Instagram', handle: 'moodhifamily', url: 'https://www.instagram.com/moodhifamily?lqvp=czhic2czZGlwdDFr&utm_source=qr' },
    { label: 'YouTube', handle: 'moudhifamily', url: 'https://www.youtube.com/@moudhifamily?si=7teWU9yiCtRZHkSt' },
  ],
  images: {
    portrait: 'portrait.webp', qassim: 'qassim.webp', riyadh: 'riyadh.webp', learning: 'learning.webp',
    hands: 'hands.webp', reader: 'reader.webp', learningArt: 'learningart.webp', journal: 'journal.webp',
  },
  blogs: [],
};

// the public side of the studio's database: reading what is published, and counting visits
const MK_SUPABASE_URL = 'https://urqjwcptkszrmccxknij.supabase.co';
const MK_PUBLISHABLE_KEY = 'sb_publishable_-Oj_ulKhf7HORmE8kmssvA_-7mL1VFK';

const safeLink = v => { try { const u = new URL(v); if (u.protocol === 'https:') return u.href; } catch { /* not a link */ } return null; };
const safeImage = v => typeof v !== 'string' ? null
  : /^assets\/[a-z0-9_-]+\.(?:webp|jpg|png)$/i.test(v) || /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : safeLink(v);
const safeEmail = v => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(String(v ?? '')) ? String(v) : null;
function normalizePhone(v) {
  let n = String(v ?? '').trim().replace(/[\s()\-]/g, '').replace(/^00/, '+');
  if (/^05[0-9]{8}$/.test(n)) n = '+966' + n.slice(1);
  if (/^\+96605[0-9]{8}$/.test(n)) n = '+966' + n.slice(5);
  return /^\+[1-9][0-9]{7,14}$/.test(n) ? n : null;
}

function mergeContent(payload) {
  const base = JSON.parse(JSON.stringify(DEFAULTS)), p = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
  for (const k of Object.keys(base)) if (typeof base[k] === 'string' && typeof p[k] === 'string') base[k] = p[k];
  if (Array.isArray(p.interests) && p.interests.length === 4 && p.interests.every(i => typeof i?.title === 'string' && typeof i?.text === 'string')) base.interests = p.interests;
  if (Array.isArray(p.social)) base.social = p.social.filter(i => i && typeof i.label === 'string' && typeof i.url === 'string').slice(0, 20);
  if (Array.isArray(p.blogs)) base.blogs = p.blogs.filter(i => i && typeof i.title === 'string' && typeof i.body === 'string').slice(0, 100);
  if (p.images && typeof p.images === 'object') for (const k of Object.keys(base.images)) if (safeImage(p.images[k])) base.images[k] = p.images[k];
  return base;
}

async function loadContent() {
  try {
    const r = await fetch(MK_SUPABASE_URL + '/rest/v1/mk_content?slot=eq.live&select=payload,revision', { headers: { apikey: MK_PUBLISHABLE_KEY }, cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw Error('unavailable');
    const rows = await r.json();
    if (!Array.isArray(rows) || rows.length !== 1 || !rows[0].payload) throw Error('missing');
    const d = mergeContent(rows[0].payload);
    d.blogs = d.blogs.filter(b => b.published === true && b.title.trim() && b.body.trim());
    return d;
  } catch {
    // without the database nobody can tell which details are still right, so none are shown
    const d = mergeContent({});
    Object.assign(d, { blogs: [], social: [], contactEmail: '', contactPhone: '', libraryUrl: '', storeUrl: '', offline: true });
    return d;
  }
}
