/*
 * Stips++ — versions and GitHub releases (for updates.js). No DOM code, tested in Node.
 */
(function (root) {
  'use strict';

  const REPO = 'MIC986/Stips-Plus';
  const LATEST_API = 'https://api.github.com/repos/' + REPO + '/releases/latest';
  const RELEASES = 'https://github.com/' + REPO + '/releases';
  // the app downloads an update only from here (and GitHub's own file host it sends you on to)
  const APK_RX = new RegExp('^https://github\\.com/' + REPO.replace('/', '\\/') + '/releases/download/[^/?#]+/[^/?#]+\\.apk$');

  /** "v1.2.0" / "1.2" -> [1, 2, 0]; null if it isn't a version. */
  function parse(v) {
    const m = /^v?(\d+)\.(\d+)(?:\.(\d+))?$/.exec(String(v || '').trim());
    return m ? [Number(m[1]), Number(m[2]), Number(m[3] || 0)] : null;
  }

  /** <0, 0, >0 like a sort; null when one isn't a version. */
  function compare(a, b) {
    const x = parse(a);
    const y = parse(b);
    if (!x || !y) return null;
    for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
    return 0;
  }

  const newer = (a, b) => (compare(a, b) || 0) > 0;

  /** What we need from GitHub's "latest release" answer. */
  function release(j) {
    if (!j || typeof j !== 'object' || j.draft || j.prerelease) return null;
    const version = parse(j.tag_name) ? String(j.tag_name).replace(/^v/, '') : null;
    if (!version) return null;
    const assets = Array.isArray(j.assets) ? j.assets : [];
    const apk = assets.map((a) => a && a.browser_download_url).find((u) => typeof u === 'string' && APK_RX.test(u)) || null;
    const page = typeof j.html_url === 'string' && j.html_url.indexOf('https://github.com/' + REPO + '/releases/') === 0 ? j.html_url : RELEASES;
    return { version, apk, page };
  }

  // The "what's new" for each version, shown once after updating to it.
  const NOTES = {
    '1.2.1': [
      ['dark_mode', 'ערכות נושא מחדש', 'כל ערכת נושא נבדקה בכל מסך: מסרים, אנשי קשר, פרופיל, עדכונים ועוד'],
      ['forum', 'עיצוב פרופיל במסרים', 'שם, מסגרת ותג במסרים ובאנשי קשר, ותג בראש הצ׳אט'],
      ['poll', 'סקר מהחץ', '"הוספת סקר" ו"עריכת סקר" בחץ של שאלה חדשה, בחלון בסגנון סטיפס'],
      ['event_available', 'כמה שאלות נשארו', 'מופיע עכשיו בטופס שאלה חדשה'],
      ['palette', 'רקעים חדשים', 'רקעים שנראו מלאכותיים צוירו מחדש, וכפתור העיצוב בטלפון זז מהחץ'],
    ],
    '1.2.0': [
      ['poll', 'סקרים', '"הוספת סקר" בטופס השאלה. בוחרים, והבחירה נכנסת לתשובה, עם תוצאות מכל התשובות'],
      ['gif_box', 'חיפוש גיפים', 'מחפשים, מגדילים ומוסיפים גיפים בלי לצאת מסטיפס'],
      ['image_search', 'גיף בלי קישור', 'מהמקלדת או מהלוח: נמצא בחיפוש, בלי שגיאה'],
      ['palette', 'עיצוב פרופיל 2.0', 'כל הרקעים והמסגרות צוירו מחדש, ויש הרבה חדשים'],
      ['link', 'קישורים בתשובות', 'קישור שצורף לתשובה מופיע שוב, עם השם שלו'],
      ['done_all', 'תשובה חדשה', 'הכפתור נעלם לבד כשרואים את התשובות החדשות'],
    ],
    '1.1.5': [
      ['system_update', 'עדכון ברור יותר באפליקציה', 'חלון אחד מסביר כל שלב, עד שאנדרואיד שואל אם להתקין'],
      ['touch_app', 'בלי ביטולים בטעות', 'המסך מכוסה עד שהשאלה מופיעה, ו"לנסות שוב" מיידי'],
      ['security', 'עזרה עם Auto Blocker', 'בטלפוני Galaxy: מה זה, למה זה חוסם, וכפתור להגדרות'],
      ['tune', 'עדכונים מההגדרות', 'לבדוק ולעדכן בכל זמן, ולבחור אם לבדוק לבד ואם להציג "מה חדש"'],
    ],
    '1.1.4': [
      ['notifications', 'עדכונים שראית כבר לא חדשים', 'עדכון שנכנס בזמן שמסך העדכונים פתוח מפסיק להיות מסומן כחדש'],
      ['bolt', 'עדכונים מגיעים מהר יותר', 'ברגע שסטיפס יודע על עדכון חדש הוא נכנס לרשימה, בלי שהפעמון יספור אותו'],
      ['local_florist', 'פרחים חיים', 'פרח שהשואל/ת שולח/ת לתשובה מופיע לבד'],
      ['update', 'מספרים רגועים יותר', 'מספר שמשתנה פשוט מתחלף בעדינות, בלי הבהוב'],
    ],
    '1.1.3': [
      ['local_florist', 'פרחים חיים', 'פרח שהשואל/ת שולח/ת לתשובה מופיע לבד'],
      ['notifications', 'עדכונים חיים', 'עדכונים חדשים נכנסים למסך העדכונים בזמן שהוא פתוח'],
      ['bolt', 'מספרים רגועים יותר', 'מספר שמשתנה פשוט מתחלף בעדינות, בלי הבהוב'],
      ['history', 'המסרים שלי נפתח בטלפון', 'וכשמפרסמים מסר חדש, הקודם מסומן "הוחלף"'],
      ['badge', 'עיצוב הפרופיל מופיע לבד', 'הצבע, המסגרת והתג ליד השם מתעדכנים תוך חצי שעה'],
    ],
    '1.1.2': [
      ['history', 'המסרים שלי נפתח בטלפון', 'וכשמפרסמים מסר חדש, הקודם מסומן "הוחלף"'],
      ['badge', 'עיצוב הפרופיל מופיע לבד', 'הצבע, המסגרת והתג ליד השם מתעדכנים תוך חצי שעה'],
      ['system_update', 'עדכונים מהירים יותר', 'גרסה חדשה מופיעה תוך שעה, וגם כשחוזרים לאפליקציה'],
      ['brush', 'נראה כמו חלק מסטיפס', 'מסך הפתיחה, ההגדרות וכל החלונות עוצבו מחדש'],
      ['bolt', 'מספרים שמתעדכנים לבד', 'תשובות, נעיצות, לייקים ודיסלייקים, בלי לרענן'],
    ],
    '1.1.1': [
      ['system_update', 'עדכונים מהירים יותר', 'גרסה חדשה מופיעה תוך שעה, וגם כשחוזרים לאפליקציה'],
      ['brush', 'נראה כמו חלק מסטיפס', 'מסך הפתיחה, ההגדרות וכל החלונות עוצבו מחדש בסגנון של סטיפס'],
      ['bolt', 'מספרים שמתעדכנים לבד', 'תשובות, נעיצות, לייקים ודיסלייקים, בלי לרענן'],
      ['forum', 'עדכונים חיים במחשב', 'שאלות ומסרים בחברים לעט נכנסים גם במחשב'],
      ['speed', 'מהיר יותר', 'הדף נטען וזז מהר יותר, גם בטלפונים חלשים'],
    ],
    '1.1.0': [
      ['brush', 'נראה כמו חלק מסטיפס', 'מסך הפתיחה, ההגדרות וכל החלונות עוצבו מחדש בסגנון של סטיפס'],
      ['bolt', 'מספרים שמתעדכנים לבד', 'תשובות, נעיצות, לייקים ודיסלייקים, בלי לרענן'],
      ['forum', 'עדכונים חיים במחשב', 'שאלות ומסרים בחברים לעט נכנסים גם במחשב'],
      ['speed', 'מהיר יותר', 'הדף נטען וזז מהר יותר, גם בטלפונים חלשים'],
      ['tune', 'הגדרות חדשות', 'כל כמה זמן לבדוק, ואם המספרים יתעדכנו'],
    ],
    '1.0.0': [
      ['history', 'המסרים שלי', 'כל מה שכתבתם בחברים לעט, גם מה שכבר ירד'],
      ['bolt', 'עדכונים חיים גם במחשב', 'וגם הזמן ליד כל תשובה מתעדכן לבד'],
      ['text_fields', 'עד 5 אותיות זהות ברצף', 'כןןןן! מי שאין לו סטיפס++ רואה (ן*4)'],
      ['smart_display', 'סרטונים ומוזיקה יפים יותר', 'תמונה, שם השיר והאמן, ותמיכה ב-ImgBB'],
      ['system_update', 'עדכונים', 'מעכשיו סטיפס++ יגיד כשיש גרסה חדשה'],
    ],
  };

  const api = { REPO, LATEST_API, RELEASES, APK_RX, parse, compare, newer, release, NOTES };
  root.StipsUpdateFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
