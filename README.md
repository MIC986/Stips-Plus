<div dir="rtl">

<p align="center">
  <img src="docs/images/hero.svg" alt="Stips+ – כל מה שחסר לסטיפס, בתוסף אחד" width="100%">
</p>

<p align="center">
  <a href="../../releases/latest"><img src="https://img.shields.io/badge/%D7%92%D7%A8%D7%A1%D7%94-0.6.5-09c286?style=for-the-badge" alt="גרסה 0.6.5"></a>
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

## התקנה

<p align="center"><img src="docs/images/install.svg" alt="שלושה שלבים: מורידים, מחלצים, טוענים" width="100%"></p>

1. מורידים את הקובץ `stips-plus-X.Y.Z.zip` מ**[הגרסה האחרונה](../../releases/latest)**.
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

- 🔒 **אין שרת.** התוסף מדבר רק עם סטיפס עצמו. אין שרת חיצוני, אין מסד נתונים ואין מעקב.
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
test/*.test.js         unit tests
docs/images/           README images
```

</div>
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
```

</div>
</details>

<br>

## תודות

שמות האימוג'י בעברית לקוחים מ-[Unicode CLDR](https://cldr.unicode.org/) ([רישיון Unicode-3.0](https://www.unicode.org/license.txt)).

<br>

<p align="center"><sub>נבנה באהבה לקהילת סטיפס 💚 &nbsp;·&nbsp; פרויקט עצמאי, לא קשור רשמית לסטיפס</sub></p>

</div>
