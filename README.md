# ETF Exposure Finder MVP

אתר סטטי פשוט לחיפוש ETF/ETP אמריקאיים לפי סקטור, תמה או סימבול ETF.

## העלאה לגיטהאב

הגרסה הזו היא FLAT כדי להקל על העלאה דרך הדפדפן. העלה את כל הקבצים לשורש הריפו, בלי תיקיות.

חובה שיהיו בשורש:

- index.html
- style.css
- app.js
- etf_universe_all.json
- sector_theme_map.json
- metadata.json
- api_endpoints.json
- ranking_rules.json
- README.md

אחרי ההעלאה, הפעל GitHub Pages:
Settings > Pages > Deploy from a branch > main > /root > Save.

## מה האתר עושה עכשיו

- חיפוש לפי סקטור או תמה, למשל שבבים, תוכנה, סייבר, ביוטק, קריפטו.
- חיפוש לפי סימבול ETF, למשל QQQ, SMH, XBI.
- הצגת Universe מלא של ETF/ETP.
- קישורי TradingView.
- סימון ETF ממונף, שורט, סחורות, אגח ועוד.

## מה לא קיים עדיין

חיפוש מניה רגילה וקבלת ETF שמחזיקים אותה + משקל דורש API חיצוני. המבנה מוכן בקובץ api_endpoints.json, אבל אין חיבור API בגרסת ה-MVP.
