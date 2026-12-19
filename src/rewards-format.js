/*
 * Stips++ — the flower path: what each number of flowers unlocks (pure: used
 * by rewards.js, profile.js, votes.js and the tests).
 *
 * Everything is worked out from the user's real Stips flower count, so there
 * is no server and nothing to trust but Stips itself. Claiming is local (each
 * account in each browser, synced where the browser syncs). Other users only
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

  const REWARDS = [
    {
      id: 'frames1', at: 25, kind: 'frame', title: 'מסגרות פריזמה', tag: 'קולקציית מסגרות',
      desc: 'שש מסגרות חדשות לתמונת הפרופיל: זכוכית צבעונית, קריסטל, אוריגמי ועוד.',
      colors: ['#7c5cff', '#22c1ee'],
    },
    {
      id: 'anim1', at: 100, kind: 'bg', title: 'רקעים חיים: אורות', tag: 'רקעים מונפשים',
      desc: 'חמישה רקעים שזזים לאט בראש הפרופיל: זוהר צפוני, מנורת לבה, גחליליות ועוד.',
      colors: ['#13c39a', '#2a7de1'],
    },
    {
      id: 'anim2', at: 150, kind: 'bg', title: 'רקעים חיים: שמיים', tag: 'רקעים מונפשים',
      desc: 'חמישה רקעים של שמיים חיים: כוכבים מנצנצים, כוכבים נופלים, עננים בשקיעה ועוד.',
      colors: ['#4a5bd8', '#f08a5d'],
    },
    {
      id: 'agree', at: 200, kind: 'feature', title: 'אחוז ההסכמה', tag: 'סטטיסטיקה',
      desc: 'ליד הניקוד של תשובה: כמה אחוזים מהמצביעים הסכימו איתה. מספרי הלייקים והדיסלייקים עצמם נשארים חינמיים.',
      colors: ['#09c286', '#0a8f6a'],
    },
    {
      id: 'anim3', at: 225, kind: 'bg', title: 'רקעים חיים: אנרגיה', tag: 'רקעים מונפשים',
      desc: 'חמישה רקעים מלאי תנועה: פלזמה, גלי חשמל, בועות אור ועוד.',
      colors: ['#ff4f8b', '#7b3cff'],
    },
    {
      id: 'frames2', at: 250, kind: 'frame', title: 'מסגרות אגדיות', tag: 'קולקציית מסגרות',
      desc: 'שש מסגרות מפוארות: עוף החול, קשקשי דרקון, אסטרולב, ערפילית ועוד.',
      colors: ['#f2b233', '#e0457b'],
    },
    {
      id: 'anim4', at: 300, kind: 'bg', title: 'רקעים חיים: יוקרה', tag: 'רקעים מונפשים',
      desc: 'חמישה רקעים יוקרתיים: אבק זהב, הולוגרמה, עלי דובדבן נושרים ועוד.',
      colors: ['#c9a14a', '#6b4bd6'],
    },
    {
      id: 'patterns', at: 500, kind: 'pattern', title: 'דוגמאות לפרופיל', tag: 'עיצוב הפרופיל',
      desc: 'דוגמה עדינה מאחורי השם, הנתונים, התשובות וקיר התודות. בוחרים דוגמה, צבע ועוצמה.',
      colors: ['#00a3a3', '#5b6bd6'],
    },
    {
      id: 'grads', at: 600, kind: 'name', title: 'מעברי צבע חדשים לשם', tag: 'עיצוב השם',
      desc: 'שנים-עשר מעברי צבע חדשים לשם שלך: הולוגרמה, אופל, זוהר צפוני ועוד.',
      colors: ['#ff6a88', '#7b61ff'],
    },
    {
      id: 'spotify', at: 750, kind: 'feature', title: 'נגן Spotify בפרופיל', tag: 'מוזיקה',
      desc: 'קישורים ל-Spotify בתיאור הפרופיל שלך הופכים לנגן שאפשר להאזין בו. בלי ניגון אוטומטי.',
      colors: ['#1ed760', '#0c8a3e'],
    },
  ];
  const byId = new Map(REWARDS.map((r) => [r.id, r]));
  const rewardById = (id) => byId.get(id) || null;

  // Which reward a numbered item belongs to (fixed ranges; free below them).
  const RANGES = {
    frame: [[101, 120, 'frames1'], [121, 140, 'frames2']],
    bg: [[101, 110, 'anim1'], [111, 120, 'anim2'], [121, 130, 'anim3'], [131, 140, 'anim4']],
    grad: [[41, 60, 'grads']],
  };
  function owner(kind, id) {
    const n = Number(id);
    for (const [a, b, r] of RANGES[kind] || []) if (n >= a && n <= b) return r;
    return null;
  }

  const isDev = (uid) => Number(uid) === DEV_ID;

  /** May someone with this many flowers (and this account) use the reward? */
  function eligible(rewardId, flowers, uid) {
    const r = rewardById(rewardId);
    if (!r) return false;
    if (isDev(uid)) return true;
    return typeof flowers === 'number' && flowers >= r.at;
  }

  /** The rewards a look needs, one each (in path order). */
  function needs(style) {
    const out = new Set();
    if (!style) return [];
    if (style.header && style.header.kind === 'bg') {
      const r = owner('bg', style.header.id);
      if (r) out.add(r);
    }
    if (style.frame) {
      const r = owner('frame', style.frame);
      if (r) out.add(r);
    }
    if (style.name && style.name.kind === 'grad') {
      const r = owner('grad', style.name.id);
      if (r) out.add(r);
    }
    if (style.pattern) out.add('patterns');
    if (style.spotify) out.add('spotify');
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
    if (s.header && s.header.kind === 'bg' && drop(owner('bg', s.header.id))) s.header = null;
    if (s.frame && drop(owner('frame', s.frame))) s.frame = null;
    if (s.name && s.name.kind === 'grad' && drop(owner('grad', s.name.id))) s.name = null;
    if (s.pattern && drop('patterns')) s.pattern = null;
    if (s.spotify && drop('spotify')) s.spotify = false;
    return { style: s, removed: REWARDS.map((r) => r.id).filter((id) => removed.has(id)) };
  }

  /**
   * Where someone stands: { flowers, done (rewards reached), next (reward or
   * null), prevAt, toNext, stepPct (0–100 toward the next), pct (whole path) }.
   */
  function progress(flowers, uid) {
    const f = Math.max(0, Number(flowers) || 0);
    const dev = isDev(uid);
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
  function trackPos(flowers, uid) {
    if (isDev(uid)) return REWARDS.length;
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

  const api = { DEV_ID, REWARDS, RANGES, rewardById, owner, isDev, eligible, needs, sanitize, progress, trackPos, spotifyLinks };
  root.StipsRewardsFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
