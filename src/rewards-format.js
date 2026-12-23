/*
 * Stips++ — the flower path: what each number of flowers unlocks (pure: used
 * by rewards.js, profile.js, votes.js and the tests).
 *
 * Everything is worked out from the user's real Stips flower count, so there
 * is no server and nothing to trust but Stips itself. What you claimed is kept
 * in this browser and, so all your devices agree, as bits in your profile's
 * invisible block (never trusted to unlock anything). Other users only
 * see what someone's flower count allows: every Stips++ checks that on its own,
 * from Stips's own profile data, wherever a look is drawn.
 *
 * A new reward is one more entry in REWARDS (ids are kept forever: claimed
 * rewards are saved by id). What a reward unlocks is said by `owns` below:
 * numbers of frames, backgrounds and name gradients are fixed (see
 * profile-frames.js / profile-backgrounds.js), so each range belongs to one
 * reward for good.
 */
(function (root) {
  'use strict';
  if (root.StipsRewardsFormat) return;

  // The Stips account of the developer: every reward, now and later.
  const DEV_ID = 424050;

  // `bit` is where a claim is saved in your profile (profile-format.js): fixed forever.
  const REWARDS = [
    {
      id: 'frames1', bit: 0, at: 25, kind: 'frame', title: 'מסגרות פריזמה', tag: 'מסגרות',
      desc: 'עשר מסגרות חדשות לתמונת הפרופיל: ויטראז׳, קריסטל, שרשרת אורות, כוכבי לכת ועוד.',
      colors: ['#7c5cff', '#22c1ee'],
    },
    {
      id: 'anim1', bit: 1, at: 100, kind: 'bg', title: 'רקעים חיים: אורות', tag: 'רקעים חיים',
      desc: 'חמישה-עשר רקעים שזזים בעדינות בראש הפרופיל: זוהר צפוני, גלגל ענק, מגדלור, מדוזות זוהרות ועוד.',
      colors: ['#13c39a', '#2a7de1'],
    },
    {
      id: 'anim2', bit: 2, at: 150, kind: 'bg', title: 'רקעים חיים: שמיים', tag: 'רקעים חיים',
      desc: 'חמישה-עשר רקעים של שמיים חיים: שביל החלב, עפיפונים, כדורים פורחים, להקת ציפורים ועוד.',
      colors: ['#4a5bd8', '#f08a5d'],
    },
    {
      id: 'agree', bit: 3, at: 200, kind: 'feature', title: 'אחוז ההסכמה', tag: 'סטטיסטיקה',
      desc: 'ליד הניקוד של תשובה: כמה אחוזים מהמצביעים הסכימו איתה. מספרי הלייקים והדיסלייקים עצמם נשארים לכולם.',
      colors: ['#09c286', '#0a8f6a'],
    },
    {
      id: 'anim3', bit: 4, at: 225, kind: 'bg', title: 'רקעים חיים: אנרגיה', tag: 'רקעים חיים',
      desc: 'חמישה-עשר רקעים מלאי קצב: אדוות, אקולייזר, פריזמה, מטוטלות ועוד.',
      colors: ['#ff4f8b', '#7b3cff'],
    },
    {
      id: 'frames2', bit: 5, at: 250, kind: 'frame', title: 'מסגרות אגדיות', tag: 'מסגרות',
      desc: 'עשר מסגרות מפוארות: עוף החול, קשקשי דרקון, טבעות שבתאי, נוצות טווס ועוד.',
      colors: ['#f2b233', '#e0457b'],
    },
    {
      id: 'anim4', bit: 6, at: 300, kind: 'bg', title: 'רקעים חיים: יוקרה', tag: 'רקעים חיים',
      desc: 'חמישה-עשר רקעים יוקרתיים: יהלומים, מנגנון שעון, וילון תיאטרון, נברשת קריסטל ועוד.',
      colors: ['#c9a14a', '#6b4bd6'],
    },
    {
      id: 'patterns', bit: 7, at: 500, kind: 'pattern', title: 'דפוסים חוזרים', tag: 'עיצוב הפרופיל',
      desc: 'דפוס עדין שחוזר על עצמו מאחורי השם והנתונים, ואם תרצו גם בקיר התודות, בפעילות ובאודות. בוחרים דפוס, צבע, עוצמה ואיפה הוא יופיע.',
      colors: ['#00a3a3', '#5b6bd6'],
    },
    {
      id: 'grads', bit: 8, at: 600, kind: 'name', title: 'מעברי צבע חדשים לשם', tag: 'עיצוב השם',
      desc: 'שנים-עשר מעברי צבע חדשים לשם שלך: הולוגרמה, אופל, זוהר צפוני ועוד.',
      colors: ['#ff6a88', '#7b61ff'],
    },
    {
      id: 'spotify', bit: 9, at: 750, kind: 'feature', title: 'נגן Spotify בפרופיל', tag: 'מוזיקה',
      desc: 'קישורים ל-Spotify בתיאור הפרופיל שלך הופכים לנגן שאפשר להאזין בו. בלי ניגון אוטומטי.',
      colors: ['#1ed760', '#0c8a3e'],
    },
    {
      id: 'patterns2', bit: 10, at: 800, kind: 'pattern', title: 'עוד דפוסים', tag: 'עיצוב הפרופיל',
      desc: 'שישה-עשר דפוסים חדשים: קשקשים, טרצו, פרפרים, רוזטות ועוד.',
      colors: ['#e86a92', '#f0a35e'],
    },
    {
      id: 'anim5', bit: 11, at: 850, kind: 'bg', title: 'רקעים חיים: טבע', tag: 'רקעים חיים',
      desc: 'חמישה-עשר רקעים של טבע חי: גלי ים, יער במבוק, שונית אלמוגים, שועל בדמדומים ועוד.',
      colors: ['#2fb36b', '#1d8fc9'],
    },
    {
      id: 'theme', bit: 12, at: 900, kind: 'theme', title: 'ערכת נושא לפרופיל', tag: 'עיצוב הפרופיל',
      desc: 'בוחרים באיזו ערכת נושא אחרים יראו את הפרופיל שלך, גם אם הם בחרו ערכה אחרת. אפשר גם להשאיר כבוי.',
      colors: ['#3e63dd', '#8e4ec6'],
    },
    {
      id: 'gold', bit: 13, at: 1000, kind: 'gold', title: 'סטיפס++ זהב', tag: 'בלעדי',
      desc: 'תג ++ זהוב ליד השם, ניצוצות על הפרופיל, שמונה דפוסים חיים, ועוד רקעים חיים, מסגרות ומעברי צבע שרק ב-1,000 פרחים.',
      colors: ['#f6c453', '#b8862b'],
    },
    {
      id: 'qcards', bit: 14, at: 1100, kind: 'feature', title: 'שאלות ותשובות בפרופיל', tag: 'תיאור הפרופיל',
      desc: 'בוחרים שאלות ותשובות מסטיפס, והן מופיעות בתיאור הפרופיל ככרטיסים. מי שאין לו סטיפס++ רואה קישור רגיל לשאלה.',
      colors: ['#09c286', '#2f7fd6'],
    },
    {
      id: 'frames3', bit: 15, at: 1150, kind: 'frame', title: 'מסגרות אגם ויער', tag: 'מסגרות',
      desc: 'עשר מסגרות חדשות לתמונת הפרופיל: חבצלות מים, דגי קוי, גחליליות, אלמוגים, לבנדר ועוד.',
      colors: ['#3aa88f', '#7a5bd0'],
    },
    {
      id: 'question', bit: 16, at: 1250, kind: 'question', title: 'עיצוב לשאלות', tag: 'שאלות',
      desc: 'כששואלים שאלה אפשר לתת לה מסגרת, דפוס וערכת נושא משלה. המסגרת נראית בכל מקום שהשאלה מופיעה בו, והדפוס והערכה בעמוד השאלה. כל הדפוסים שפתחת לפרופיל מחכים גם כאן.',
      colors: ['#ff7a59', '#c2459b'],
    },
    {
      id: 'qborders1', bit: 17, at: 1300, kind: 'qborder', title: 'מסגרות מאוירות לשאלות', tag: 'שאלות',
      desc: 'עשר מסגרות חדשות לשאלה: ענף זית, תחרה, סרט קולנוע, גלי ים, שרשרת אורות ועוד.',
      colors: ['#e0567a', '#f2a541'],
    },
    {
      id: 'live2', bit: 18, at: 1350, kind: 'pattern', title: 'עוד דפוסים חיים', tag: 'דפוסים חיים',
      desc: 'עשרה דפוסים חדשים שזזים לאט מאחורי התוכן: גחליליות, בועות, עלי כותרת, גשם קל, משי ועוד. לפרופיל וגם לשאלות.',
      colors: ['#2aa7c9', '#5a59d6'],
    },
    {
      id: 'qborders2', bit: 19, at: 1450, kind: 'qborder', title: 'מסגרות יוקרה לשאלות', tag: 'שאלות',
      desc: 'עוד עשר מסגרות לשאלה, מהעשירות ביותר: זהב מרוקע, אופל, ויטראז׳, זוהר צפוני, קטיפה ועוד.',
      colors: ['#c79a3a', '#7d3fb2'],
    },
    {
      id: 'entrance', bit: 20, at: 1500, kind: 'entrance', title: 'כניסה לפרופיל', tag: 'עיצוב הפרופיל',
      desc: 'כשפותחים את הפרופיל שלך הוא מתעורר לחיים לרגע: הרקע, התמונה, השם והמספרים נכנסים יחד בתנועה קצרה. בוחרים אחת מתוך עשר כניסות.',
      colors: ['#ffb347', '#ff5e8a'],
    },
  ];
  const byId = new Map(REWARDS.map((r) => [r.id, r]));
  const rewardById = (id) => byId.get(id) || null;

  // Which reward a numbered item belongs to (fixed ranges; free below them).
  const RANGES = {
    frame: [[101, 120, 'frames1'], [121, 140, 'frames2'], [141, 160, 'gold'], [161, 180, 'frames3']],
    bg: [[101, 110, 'anim1'], [111, 120, 'anim2'], [121, 130, 'anim3'], [131, 140, 'anim4'], [141, 150, 'anim5'], [151, 160, 'gold'],
      [161, 165, 'anim1'], [166, 170, 'anim2'], [171, 175, 'anim3'], [176, 180, 'anim4'], [181, 185, 'anim5'], [186, 190, 'gold']],
    grad: [[41, 60, 'grads'], [61, 80, 'gold']],
    pattern: [[1, 40, 'patterns'], [41, 100, 'patterns2'], [101, 140, 'gold'], [141, 180, 'live2']],
    sparkle: [[1, 60, 'gold']],
    entrance: [[1, 60, 'entrance']],
    // a question's own things: its border (question-borders.js)
    qborder: [[1, 40, 'question'], [41, 80, 'qborders1'], [81, 120, 'qborders2']],
  };
  /**
   * A live background's number that, up to 1.4.0, was also a still background
   * (chosen before live ones existed): that still one, under its new number.
   */
  function legacyStill(id) {
    const n = Number(id);
    return (n >= 101 && n <= 111) || (n >= 120 && n <= 127) ? { kind: 'bg', id: n + 100 } : null;
  }
  function owner(kind, id) {
    const n = Number(id);
    for (const [a, b, r] of RANGES[kind] || []) if (n >= a && n <= b) return r;
    return null;
  }

  const isDev = (uid) => Number(uid) === DEV_ID;
  /** Does this account get every reward? (the developer, unless they turned it off) */
  const allOpen = (uid, devOff) => isDev(uid) && !devOff;

  /** May someone with this many flowers (and this account) use the reward? */
  function eligible(rewardId, flowers, uid, devOff) {
    const r = rewardById(rewardId);
    if (!r) return false;
    if (allOpen(uid, devOff)) return true;
    return typeof flowers === 'number' && flowers >= r.at;
  }

  /** The rewards a look needs, one each (in path order). */
  function needs(style) {
    const out = new Set();
    if (!style) return [];
    const add = (r) => r && out.add(r);
    if (style.header && style.header.kind === 'bg') add(owner('bg', style.header.id));
    if (style.frame) add(owner('frame', style.frame));
    if (style.name && style.name.kind === 'grad') add(owner('grad', style.name.id));
    if (style.pattern) add(owner('pattern', style.pattern.id) || 'patterns');
    if (style.sparkle) add(owner('sparkle', style.sparkle.id) || 'gold');
    if (style.spotify) add('spotify');
    if (style.theme) add('theme');
    if (style.gold) add('gold');
    if (style.cards && style.cards.length) add('qcards');
    if (style.entrance) add(owner('entrance', style.entrance) || 'entrance');
    return REWARDS.map((r) => r.id).filter((id) => out.has(id));
  }

  /**
   * The look with every part whose reward isn't allowed taken out.
   * ok(rewardId) -> boolean. Returns { style, removed: [rewardId] }.
   */
  function sanitize(style, ok) {
    if (!style) return { style, removed: [] };
    const s = JSON.parse(JSON.stringify(style));
    const removed = new Set();
    const drop = (r) => r && !ok(r) && (removed.add(r), true);
    if (s.header && s.header.kind === 'bg' && drop(owner('bg', s.header.id))) s.header = legacyStill(s.header.id);
    if (s.frame && drop(owner('frame', s.frame))) s.frame = null;
    if (s.name && s.name.kind === 'grad' && drop(owner('grad', s.name.id))) s.name = null;
    if (s.pattern && drop(owner('pattern', s.pattern.id) || 'patterns')) s.pattern = null;
    if (s.sparkle && drop(owner('sparkle', s.sparkle.id) || 'gold')) s.sparkle = null;
    if (s.spotify && drop('spotify')) s.spotify = false;
    if (s.theme && drop('theme')) s.theme = 0;
    if (s.gold && drop('gold')) s.gold = false;
    if (s.cards && s.cards.length && drop('qcards')) s.cards = [];
    if (s.entrance && drop(owner('entrance', s.entrance) || 'entrance')) s.entrance = 0;
    return { style: s, removed: REWARDS.map((r) => r.id).filter((id) => removed.has(id)) };
  }

  /**
   * The same for a question's look ({border, pattern, theme}): all of it needs
   * the question reward, and each border and pattern the reward it belongs to.
   */
  function needsQuestion(look) {
    const out = new Set();
    if (!look || !(look.border || look.pattern || look.theme)) return [];
    out.add('question');
    if (look.border) out.add(owner('qborder', look.border) || 'question');
    if (look.pattern) out.add(owner('pattern', look.pattern.id) || 'patterns');
    return REWARDS.map((r) => r.id).filter((id) => out.has(id));
  }
  function sanitizeQuestion(look, ok) {
    const s = { border: 0, pattern: null, theme: 0 };
    if (!look || !ok('question')) return s;
    if (look.border && ok(owner('qborder', look.border) || 'question')) s.border = look.border;
    if (look.pattern && ok(owner('pattern', look.pattern.id) || 'patterns')) s.pattern = Object.assign({}, look.pattern);
    if (look.theme) s.theme = look.theme;
    return s;
  }

  /** Claimed reward ids <-> the bits saved in a profile. */
  function maskOf(ids) {
    let m = 0;
    for (const id of ids) {
      const r = rewardById(id);
      if (r) m |= 1 << r.bit;
    }
    return m >>> 0;
  }
  const idsOf = (mask) => REWARDS.filter((r) => (Number(mask) >>> r.bit) & 1).map((r) => r.id);

  /**
   * Where someone stands: { flowers, done (rewards reached), next (reward or
   * null), prevAt, toNext, stepPct (0–100 toward the next), pct (whole path) }.
   */
  function progress(flowers, uid, devOff) {
    const f = Math.max(0, Number(flowers) || 0);
    const dev = allOpen(uid, devOff);
    const done = REWARDS.filter((r) => dev || f >= r.at).length;
    const next = dev ? null : REWARDS.find((r) => f < r.at) || null;
    const prevAt = next ? REWARDS.slice().reverse().find((r) => r.at <= f)?.at || 0 : f;
    const last = REWARDS[REWARDS.length - 1].at;
    const stepPct = next ? Math.max(0, Math.min(100, ((f - prevAt) / (next.at - prevAt)) * 100)) : 100;
    return { flowers: f, done, next, prevAt, toNext: next ? next.at - f : 0, stepPct, pct: dev ? 100 : Math.min(100, (f / last) * 100) };
  }

  /**
   * Where a flower count sits on the path, from 0 (start) to REWARDS.length
   * (the last reward): whole numbers are the rewards, so the line between two
   * rewards fills evenly however far apart their numbers are.
   */
  function trackPos(flowers, uid, devOff) {
    if (allOpen(uid, devOff)) return REWARDS.length;
    const f = Math.max(0, Number(flowers) || 0);
    let prev = 0;
    for (let i = 0; i < REWARDS.length; i++) {
      const at = REWARDS[i].at;
      if (f < at) return i + (f - prev) / (at - prev);
      prev = at;
    }
    return REWARDS.length;
  }

  /**
   * Spotify links in a profile description, in order, without repeats (at
   * most `max`): [{ type, id, src, tall }]. src is Spotify's own player,
   * which never starts by itself (no autoplay).
   */
  const SPOTIFY_RX = /https?:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]{22})(?![A-Za-z0-9])/g;
  function spotifyLinks(text, max = 3) {
    const out = [];
    const seen = new Set();
    for (const m of String(text || '').matchAll(SPOTIFY_RX)) {
      const key = m[1] + ':' + m[2];
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ type: m[1], id: m[2], src: 'https://open.spotify.com/embed/' + m[1] + '/' + m[2], tall: !(m[1] === 'track' || m[1] === 'episode') });
      if (out.length >= max) break;
    }
    return out;
  }

  const api = { DEV_ID, REWARDS, RANGES, rewardById, owner, isDev, allOpen, eligible, needs, sanitize, needsQuestion, sanitizeQuestion, maskOf, idsOf, progress, trackPos, spotifyLinks };
  root.StipsRewardsFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
