<div dir="rtl">

<p align="center">
  <img src="docs/images/hero.svg" alt="Stips+ – כל מה שחסר לסטיפס, בתוסף אחד" width="100%">
</p>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/badge/%D7%92%D7%A8%D7%A1%D7%94-0.7.0-09c286?style=for-the-badge" alt="גרסה 0.7.0"></a>
  <img src="https://img.shields.io/badge/Chrome%20%C2%B7%20Edge%20%C2%B7%20Firefox-09c286?style=for-the-badge" alt="Chrome · Edge · Firefox">
  <img src="https://img.shields.io/badge/%D7%91%D7%9C%D7%99%20%D7%A9%D7%A8%D7%AA-07a571?style=for-the-badge" alt="בלי שרת">
</p>

<p align="center">
  <b><a href="#התקנה">התקנה</a></b> &nbsp;&nbsp;
</p>

<p align="center">
  <b><a href="#התקנה">התקנה</a></b> &nbsp;·&nbsp;
  <b><a href="#מה-יש-בפנים">מה יש בפנים</a></b> &nbsp;·&nbsp;
  <b><a href="#פרטיות">פרטיות</a></b> &nbsp;·&nbsp;
  <b><a href="#שאלות-נפוצות">שאלות נפוצות</a></b> &nbsp;·&nbsp;
  <b><a href="#למפתחים">למפתחים</a></b>
</p>

<br>

**Stips+&lrm;** הוא תוסף חינמי לדפדפן שמשדרג את [סטיפס](https://stips.co.il). הוא מוסיף לאתר דברים שתמיד היו חסרים בו, בלי לשנות את מה שאתם כבר מכירים: האתר נראה ומתנהג אותו דבר, רק עם יותר אפשרויות.

והכי חשוב: **גם מי שאין לו את התוסף מבין הכול.** תגובה נשלחת עם `^` רגיל, תיוג עם `@שם` רגיל, ואימוג'י עם השם שלו בעברית. מי שיש לו את התוסף פשוט רואה את זה יפה יותר.

<br>

<p align="center"><img src="docs/images/demo.gif" alt="הדגמה: תגובה לתגובה, תיוג חבר, תמונה מקישור ומעבר לערכת נושא כהה" width="100%"></p>

<br>

## מה יש בפנים

<!-- פיצ'ר חדש? מוסיפים כאן עוד בלוק באותו מבנה: כותרת, משפט אחד, תמונה מ-docs/images ופרטים מקופלים -->

### ↩️ תגובה לתגובה

עונים ישירות לתשובה מסוימת, ורואים את השיחה מסודרת בשרשור מתחת לתשובה, כמו ברשתות החברתיות.

<p align="center"><img src="docs/images/threads.svg" alt="שרשור תגובות מתחת לתשובה" width="100%"></p>

<details>
<summary><b>איך זה עובד</b></summary>
<br>

- **כפתור "הגב"** מופיע מתחת לכל תשובה. הוא פותח את תיבת התשובה וכותב בה `^` עם המספר הנכון, בדיוק כמו שהייתם כותבים בעצמכם. אם בינתיים נוספו תשובות, המספר מתעדכן לבד.
- **מי שיש לו את התוסף** רואה במקום ה-`^` שם קטן וציטוט ("↩ יואב · פיצה מטר..."), ולחיצה עליו קופצת לתשובה המקורית.
- **שרשורים מקופלים** כברירת מחדל, עם "הצג N תגובות" ו"הסתר תגובות". אפשר לענות גם לתגובה של תגובה.
- **תגובות חדשות מסומנות** ב"חדש" וב-"N חדשות" על השרשור, עד שרואים אותן.
- התוסף מזהה גם `^` שאנשים כותבים בלי התוסף: `^`, `^^^`, `^18`, `18^`, בתחילת התשובה או בסופה. `^_^` או `x^2` לא נחשבים.

</details>

<br>

### @ תיוג חברים

כותבים `@` בתשובה, בוחרים מהרשימה, והחבר מקבל עדכון שתייגו אותו.

<p align="center"><img src="docs/images/mentions.svg" alt="רשימת השלמה אוטומטית של משתמשים" width="100%"></p>

<details>
<summary><b>איך זה עובד</b></summary>
<br>

- **השלמה אוטומטית:** קודם מופיעים מי ששאל, מי שכבר ענה, אנשי הקשר שלכם ומי שיש לכם איתו שיחה. מתחתם, כל שאר משתמשי סטיפס דרך החיפוש של האתר.
- **עדכון בהודעה פרטית:** אחרי שהתשובה מתפרסמת, מי שתייגתם מקבל הודעה פרטית בסטיפס עם קישור לתשובה. אפשר לכבות את זה במתג שמעל התיבה.
- **תשובה אנונימית:** המתג ננעל כבוי, כדי שההודעה לא תחשוף אתכם.
- **אצל מי שתויג ויש לו את התוסף,** ההודעה מופיעה ב"עדכונים" ולא כשיחה, ולחיצה עליה קופצת ישר לתשובה.
- **`@שם` בתשובה** הופך לקישור ירוק לפרופיל.
- **נגד ספאם:** עד 5 מתויגים לתשובה, 12 הודעות בשעה ו-30 ביום, ואותו אדם לא מקבל שוב עדכון על אותה שאלה במשך 12 שעות. תיוג שנוסף בעריכה לא שולח כלום.

</details>

<br>

### 🔔 עדכונים חכמים

מישהו הגיב לתשובה שלכם? תייג אתכם? תראו את זה ישר ב"עדכונים", עם ציטוט קצר ממה שנכתב.

<p align="center"><img src="docs/images/notifications.svg" alt="רשימת העדכונים עם תגובה ותיוג" width="100%"></p>

<details>
<summary><b>איך זה עובד</b></summary>
<br>

- כשפותחים את "עדכונים", התוסף בודק את השאלות שיש עליהן עדכון חדש, וכל תגובה לתשובה שלכם הופכת לעדכון נפרד: "דנה הגיב/ה לתשובה שלך".
- לחיצה על העדכון פותחת את השאלה, פותחת את השרשור וקופצת לתגובה עצמה.
- התוסף אף פעם לא טוען את העדכונים ברקע, כדי שסטיפס לא יסמן אותם כנקראו לפני שראיתם אותם.

</details>

<br>

### 😂 אימוג'י אמיתיים

סטיפס מוחק את רוב האימוג'י. עם התוסף אפשר לכתוב כל אימוג'י, בתשובות, בשאלות, בתיאורים ובהודעות.

<p align="center"><img src="docs/images/emoji.svg" alt="אותה תשובה עם התוסף ובלעדיו" width="100%"></p>

<details>
<summary><b>איך זה עובד</b></summary>
<br>

רגע לפני השליחה, התוסף מחליף כל אימוג'י בשם הרשמי שלו בעברית בין נקודתיים. מי שיש לו את התוסף רואה את האימוג'י, ומי שאין לו רואה את השם ומבין מה נשלח:

| אימוג'י | מי שאין לו את התוסף רואה |
|:---:|---|
| 😂 | `:פרצוף_עם_דמעות_שמחה:` |
| ❤️ | `:לב_אדום:` |
| 👍🏽 | `:אגודל_למעלה_גוון_עור_בינוני:` |
| 🇮🇱 | `:דגל_ישראל:` |
| 👨‍👩‍👧 | `:משפחה_איש_אישה_בת:` |

- כל השמות (כמעט 4,000) מובנים בתוסף. לא צריך להוריד או להגדיר כלום.
- גם מי שכותב בעצמו `:אש:` יראה 🔥 אצל מי שיש לו את התוסף.
- טקסט רגיל כמו `10:30:00` או `שאלה: תשובה:` לא משתנה.
- ב-Windows דגלים מוצגים כשתי אותיות (IL). זו מגבלה של הגופן של Windows.

</details>

<br>

### 🎨 ערכות נושא

עשר ערכות צבעים לכל האתר, בהירות וכהות. בוחרים מהכפתור הקטן בפינת המסך או ישר מתוך ההגדרות של סטיפס.

<p align="center"><img src="docs/images/themes.svg" alt="סטיפס בערכת הנושא חצות, עם חלון הבחירה פתוח" width="100%"></p>

<details>
<summary><b>איך זה עובד</b></summary>
<br>

- **בהירות:** ברירת מחדל, קרם, כפור.
- **כהות:** חצות, שחור מלא, כחול לילה, פחם, יער, ים עמוק, דרקולה.
- בהגדרות של סטיפס יש שתי שורות חדשות: **ערכת נושא**, שפותחת תצוגה מקדימה של כל הערכות, ו**כפתור ערכת נושא בפינת המסך**, שמסתירה או מחזירה את הכפתור.
- הצבעים חלים על כל האתר, וגם על מה שהתוסף מוסיף: שרשורים, תיוגים, תמונות וסרטונים.
- הבחירה נשמרת בדפדפן ומתעדכנת מיד בכל הלשוניות הפתוחות. היא חלה רק אצלכם, ואחרים רואים את סטיפס כרגיל.

</details>

<br>

### 🖼️ תמונות וסרטונים בתוך ההודעה

מישהו שלח קישור לתמונה או לסרטון? רואים אותו ישר בתוך ההודעה, בלי לפתוח לשונית חדשה.

<p align="center"><img src="docs/images/media.svg" alt="תשובה עם קישור, ומתחתיה התמונה והסרטון" width="100%"></p>

<details>
<summary><b>איך זה עובד</b></summary>
<br>

- עובד עם הקישורים שהכי נפוצים בסטיפס: תמונות מ-**ImgBB** ו-**Postimages**, וסרטונים מ-**Streamable**.
- עובד בתשובות, בתיאור השאלה ובקישור שמצורף לשאלה, וגם בהודעות פרטיות.
- הקישור עצמו נשאר בטקסט ונהיה לחיץ, והתמונה מופיעה מתחתיו. לחיצה על התמונה מגדילה אותה, ו-Esc סוגר.
- סרטון מופיע עם תמונה מקדימה, ומתנגן רק כשלוחצים עליו.
- התמונות נטענות רק כשמגיעים אליהן בגלילה, ככה הדף נשאר מהיר. עד 4 בכל הודעה.
- מי שאין לו את התוסף רואה את הקישור כרגיל.

</details>

<br>

### 🗑️ ניקוי קיר התודות

נמאס למחוק תודות אחת אחת? בפרופיל שלכם מופיע כפתור שמוחק את כל קיר התודות בלחיצה אחת, בלי לעבור תודה תודה.

<p align="center"><img src="docs/images/thanks.svg" alt="כפתור מחיקת כל התודות בראש קיר התודות, וחלון האישור" width="100%"></p>

<details>
<summary><b>איך זה עובד</b></summary>
<br>

- נכנסים לפרופיל שלכם, ובראש קיר התודות מופיע **מחיקת כל התודות**. אצל אחרים הכפתור לא מופיע.
- לפני שמשהו נמחק, נפתח חלון אישור שמראה כמה תודות יש ומסביר מה יקרה. **אי אפשר להחזיר תודות שנמחקו.**
- המחיקה זהה למחיקה הרגילה של סטיפס ("מחיקה" בתפריט של כל תודה), רק שהתוסף עושה את זה בשבילכם, אחת אחרי השנייה.
- המחיקה הולכת בקצב קבוע של בערך 75 תודות בדקה, עם הפסקות קצרות בדרך. ככה סטיפס לא חוסם אתכם זמנית (שגיאה 1015). חלון האישור מראה כמה זמן זה ייקח בערך, ומסביר למה זה לא מיידי.
- רואים התקדמות חיה וכמה זמן נשאר, והתודות נעלמות מהמסך תוך כדי. אפשר לעצור באמצע בכפתור **עצירה**.
- נמחקות רק תודות שסטיפס עצמו מרשה לכם למחוק. אם סטיפס מבקש להאט, המחיקה נעצרת מיד.

</details>

<br>

## התקנה

ההתקנה לוקחת דקה, וצריך לעשות אותה רק פעם אחת. ככה זה נראה ב-Chrome:

<p align="center"><img src="docs/images/install.gif" alt="הדגמה של ההתקנה: מורידים, מחלצים, מדליקים מצב מפתח וטוענים את התיקייה" width="100%"></p>

1. מורידים מ**[הגרסה האחרונה](../../releases/latest)** את הקובץ שמתאים לדפדפן שלכם:
   `stips-plus-X.Y.Z-chrome.zip` ל-Chrome ול-Edge, או `stips-plus-X.Y.Z-firefox.zip` ל-Firefox.
2. מחלצים אותו לתיקייה קבועה במחשב (התוסף נטען ממנה, אז לא מוחקים אותה).
3. טוענים לדפדפן:

<table>
<tr>
<td width="50%" valign="top">

**Chrome / Edge**

1. פותחים `chrome://extensions`<br>(ב-Edge: `edge://extensions`)
2. מדליקים את **מצב מפתח** (Developer mode)
3. לוחצים **Load unpacked** ובוחרים את התיקייה שחילצתם

</td>
<td width="50%" valign="top">

**Firefox** (גרסה 128 ומעלה)

1. פותחים `about:debugging#/runtime/this-firefox`
2. לוחצים **Load Temporary Add-on**
3. בוחרים את הקובץ `manifest.json` שבתיקייה

ב-Firefox תוסף כזה נמחק כשסוגרים את הדפדפן. להתקנה קבועה צריך גרסה חתומה (קובץ `.xpi`), אם יש כזו בעמוד הגרסה.

</td>
</tr>
</table>

**עדכון לגרסה חדשה:** מחלצים את הגרסה החדשה לאותה תיקייה, לוחצים 🔄 ליד התוסף בדף התוספים, ומרעננים את סטיפס.

<br>

## פרטיות

- 🔒 **אין שרת.** אין לתוסף שרת משלו, אין מסד נתונים ואין מעקב.
- 🖼️ **תמונות וסרטונים נטענים רק כשצריך.** רק כשבהודעה יש קישור ל-ImgBB, ל-Postimages או ל-Streamable, התוסף פונה לאתר הזה כדי למצוא את התמונה או את הסרטון. הוא לא שולח לשם שום מידע עליכם.
- 💾 **הכול נשמר אצלכם.** מה שראיתם ומה שנשלח נשמר רק בזיכרון של הדפדפן שלכם.
- ✉️ **הודעות נשלחות רק כשאתם מתייגים,** מהחשבון שלכם, ורק אם המתג דלוק.
- 🐢 **שומר על סטיפס.** אם סטיפס מבקש להאט (שגיאה 429 או 1015), התוסף עוצר את כל הבקשות שלו ל-15 דקות. האתר עצמו ממשיך לעבוד כרגיל.

<br>

## שאלות נפוצות

<details>
<summary><b>מי שאין לו את התוסף יראה משהו מוזר?</b></summary>
<br>
לא. הוא יראה תשובה רגילה עם <code>^</code> (כמו שכולם כבר כותבים), <code>@שם</code> רגיל, ואימוג'י כשם בעברית בין נקודתיים.
</details>

<details>
<summary><b>התוסף שולח הודעות בשמי?</b></summary>
<br>
רק כשאתם מתייגים מישהו בתשובה והמתג "יקבל/ה עדכון" דלוק. אפשר לכבות אותו לפני השליחה, ובתשובה אנונימית הוא כבוי תמיד.
</details>

<details>
<summary><b>אפשר להסתיר את הכפתור של ערכות הנושא?</b></summary>
<br>
כן. בהגדרות של סטיפס מכבים את "כפתור ערכת נושא בפינת המסך". עדיין אפשר להחליף ערכה מהשורה "ערכת נושא" שבאותו מסך.
</details>

<details>
<summary><b>למה תמונה מסוימת לא מופיעה?</b></summary>
<br>
התוסף מציג רק קישורים ל-ImgBB, ל-Postimages ול-Streamable. אם התמונה נמחקה מהאתר המקורי, נשאר רק הקישור.
</details>

<details>
<summary><b>זה עובד בטלפון?</b></summary>
<br>
כרגע לא. התוסף עובד בדפדפני מחשב: Chrome, Edge ו-Firefox (וגם דפדפנים שמבוססים על Chrome, כמו Brave ו-Opera).
</details>

<details>
<summary><b>משהו לא עובד. מה עושים?</b></summary>
<br>
מרעננים את סטיפס. אם זה לא עוזר, לוחצים 🔄 ליד התוסף בדף התוספים ומרעננים שוב. אם הבעיה נשארת, <a href="../../issues/new">פותחים דיווח</a> ומספרים מה קרה ובאיזה דפדפן.
</details>

<br>

## למפתחים

<details>
<summary><b>מבנה הקוד</b></summary>
<br>

<div dir="ltr">

```
manifest.json          Manifest V3, runs on stips.co.il
src/net.js             requests to Stips, with a 15-minute pause on 429/503
src/markers.js         parsing and writing ^ markers (no DOM, tested)
src/threads.js         thread tree, fold/unfold, reply button, "new" marks
src/threads.css        styles in the site's look (Arial, #09c286)
src/mention-format.js  mention message text and @name parsing (tested)
src/mentions.js        @ autocomplete, profile links, consent switch, sending
src/mentions.css       dropdown, links and switch styles
src/emoji-names.js     English emoji names (generated from Unicode)
src/emoji-names-he.js  Hebrew emoji names (generated from Unicode CLDR)
src/emoji.js           emoji encode / decode (tested)
src/emoji-dom.js       emoji in the tab title and the plain no-app page
src/page-hook.js       page context: emoji in API traffic, mention and reply updates
src/themes-css.js      theme stylesheet (from Stips Themes by uribij)
src/themes.js          themes: colors, corner picker, rows in Stips settings
src/media.js           image / video links: linkify, embeds, lightbox (tested)
src/media.css          embed and lightbox styles
src/background.js      finds the image or video behind an ImgBB / Postimages / Streamable link
src/thanks.js          "delete all" for your own wall of thanks (tested)
src/thanks.css         its bar and confirmation dialog
test/*.test.js         unit tests
tools/build.js         builds the Chrome and Firefox release zips into dist/
docs/images/           README images and GIFs
tools/gifs/            scripted scenes that record the README GIFs (see tools/gifs/README.md)
```

</div>
</details>

<details>
<summary><b>בניית קבצי ההורדה</b></summary>
<br>

ב-Chrome הרקע של התוסף רץ כ-`service_worker`, וב-Firefox כ-`scripts`. כדי ש-Chrome לא יציג אזהרה, ה-`manifest.json` שבקוד הוא של Chrome, והסקריפט מכין ל-Firefox עותק מתוקן. לא צריך להתקין כלום חוץ מ-Node:

<div dir="ltr">

```
node tools/build.js
```

</div>

נוצרים שני קבצים בתיקייה `dist`, ואותם מעלים לגרסה בגיטהאב.

</details>

<details>
<summary><b>בדיקות</b></summary>
<br>

<div dir="ltr">

```
node test/markers.test.js
node test/mentions.test.js
node test/emoji.test.js
node test/page-hook.test.js
node test/media.test.js
node test/thanks.test.js
```

</div>
</details>

<br>

## תודות

- ערכות הנושא מבוססות על [Stips Themes](https://gitlab.com/Uribij/stips-theme-selector) של **uribij**. תודה ענקית! 🎨
- שמות האימוג'י בעברית לקוחים מ-[Unicode CLDR](https://cldr.unicode.org/) ([רישיון Unicode-3.0](https://www.unicode.org/license.txt)).

<br>

<p align="center"><sub>נבנה באהבה לקהילת סטיפס 💚 &nbsp;·&nbsp; פרויקט עצמאי, לא קשור רשמית לסטיפס</sub></p>

</div>
