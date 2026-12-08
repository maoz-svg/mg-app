/* The e-mail that goes with the North Quarter investor booklet (his letter, 2026-10-03), for one
   person or several and, for one, a man or a woman. Only the greeting changes: the rest is written
   from the company and addresses no one in the second person. Composed as PLAIN TEXT (what he sees
   and edits in the preview); the HTML part and the signature card come from
   harbour-mail-template.js (window.MAOZ_MAIL_TEMPLATE.textToHtml), loaded before this file.

   Copy-edits of his draft, each reversible here: "לפהקדה" -> "להפקדה"; the parcel is one (גוש 6663
   חלקה 18), so "החלקות מיועדת / נמצאת ... צפויים להנות" -> "החלקה מיועדת / נמצאת ... צפויה ליהנות";
   the "*" notes become "•" bullets; the umbrella agreement is dated 23/11/2025 (his draft said 2026,
   he confirmed 2025 on 2026-10-03); the street on the plan's southern edge is "כנפי נשרים" (his draft said
   "כנפי ישרים"; the committee's own papers name Kanfei Nesharim - fixed 2026-12-08).

   2026-12-08 (his ask): the same letter in English - compose({lang:'en'}), one form for everyone, line for line
   with the Hebrew and in the words of his English deck (The Northern Quarter, The Metro Quarter, VATMAL) - and a
   send without the investor deck: compose({deck:false}) leaves the deck out of the closing sentence.
   Plain ES5. */
(function (root) {
  'use strict';
  // his subject (2026-10-03). It starts with a right-to-left mark: a mail client sets a subject's
  // direction from its first strong letter, and without the mark the leading "Maoz Group" made the
  // whole line left-to-right, the Hebrew and the quotes out of order.
  var SUBJECT = '‏Maoz Group - השקעה בפרויקט "הרובע הצפוני הרצליה - שכונת המטרו"';

  var SUBJECT_EN = 'Maoz Group - Investment in "The Northern Quarter Herzliya - The Metro Quarter"';

  function composeEn(opts) {
    var names = String(opts.names || '').replace(/\s+/g, ' ').replace(/[\s,.]+$/, '').trim();
    var lines = [
      names ? 'Dear ' + names + ',' : 'Hello,',
      'Further to our pleasant meeting, please find attached additional materials regarding the investment in "The Northern Quarter Herzliya - The Metro Quarter".',
      '',
      'About the plan -',
      '',
      'TAMAL 3006 – "The Northern Quarter Herzliya - The Metro Quarter" is a detailed plan promoted by the VATMAL (Israel\'s National Committee for the Planning and Construction of Preferred Housing Areas), which sets out the guidelines and provisions for establishing a new urban quarter on approximately 910 dunams in northern Herzliya.',
      '',
      'The plan is led by the VATMAL and was designed by the architecture and urban planning firm "Farhi Zafrir".',
      '',
      'The plan provides the planning framework for a new urban quarter on the northern land reserves of Herzliya and Kfar Shmaryahu, including the site of the Herzliya Airport, which is being vacated - for which a zoning plan named "Kiryat HaMaslul" was approved in 2023.',
      '',
      '• In May 2026 the VATMAL planning committee convened to discuss the deposit of the plan and resolved to deposit it; the plan is now at the stage defined as "fulfilling the conditions for deposit".',
      '',
      'The plan borders HaBrigada HaYehudit and Kanfei Nesharim streets to the south (near the Interdisciplinary Center - Reichman University), Highway 531 to the north, and Kfar Shmaryahu / Highway 20 to the west.',
      '',
      'The new quarter is set to include approximately 9,640 new residential units, approximately 698,449 sqm of employment and commercial space, and an expansive park along the western edge of the site, linked to the municipal park system to the north and to the quarter\'s follow-on plan - "The Park Quarter" - with new cycling and pedestrian paths, and educational, leisure and recreation facilities.',
      '',
      '• On 23 November 2025 it was announced that a framework development agreement had been signed between the Herzliya Municipality and the State, which includes the new Northern Quarter.',
      '',
      'Additional highlights of the transaction -',
      '',
      '• Block 6663, Parcel 18.',
      '• The parcel is designated in its entirety for urban development and residential use - "yellow" land (under TAMAM 5, the approved District Master Plan) and zoned for high-density residential construction under the comprehensive master plan of the city of Herzliya (HR 2530).',
      '• The parcel lies within the radius of influence of the "Interdisciplinary Center" metro station under the approved TAMA 70, and is therefore expected to benefit from particularly high building rights (FAR) compared with other parcels in the plan - any additional rights obtained belong to the group\'s investors, without any limitation.',
      '• The entire parcel is consolidated in full (100%) under a co-ownership and management agreement led by "Canada Israel", which provides considerable strength and a strong position vis-a-vis the appraiser and the plan\'s developers.',
      '',
      (opts.deck === false ? 'Please find attached an investor booklet' : 'Please find attached the investor presentation + an investor booklet') +
        ' with the investment calculator, including forecasts and estimates of the appreciation, based on the current statutory status and taken from a conservative perspective.',
      '',
      'Kind regards,'
    ];
    return { subject: SUBJECT_EN, text: lines.join('\n') };
  }

  /* opts: { names, number: 's' | 'p', gender: 'm' | 'f' (singular only), lang: 'en' for the English letter
            (number and gender are then not used), deck: false when no investor deck goes with the mail } */
  function compose(opts) {
    if (opts && opts.lang === 'en') return composeEn(opts);
    var plural = opts.number === 'p';
    var female = !plural && opts.gender === 'f';
    var names = String(opts.names || '').replace(/\s+/g, ' ').replace(/[\s,.]+$/, '').trim();
    var dear = plural ? 'היקרים' : (female ? 'היקרה' : 'היקר');
    var lines = [
      'היי ' + (names ? names + ' ' : '') + dear + ',',
      'בהמשך לפגישתנו הנעימה, מצ"ב חומרים נוספים אודות השקעה במתחם "הרובע הצפוני הרצליה - שכונת המטרו".',
      '',
      'אודות התוכנית -',
      '',
      'תמ"ל 3006 – "הרובע הצפוני הרצליה - שכונת המטרו" הינה תכנית מפורטת אשר מקודמת ע"י הותמ"ל (ועדה לתכנון ובנייה של מתחמים מועדפים לדיור) וקובעת הנחיות והוראות להקמתו של רובע עירוני חדש על שטח של כ-910 דונם בצפון הרצליה.',
      '',
      'התוכנית מובלת על ידי הותמ"ל ותוכננה על ידי משרד האדריכלים ומתכנני הערים "פרחי צפריר".',
      '',
      'התוכנית מהווה מסגרת תכנונית להקמת רובע עירוני חדש בעתודות הקרקע הצפוניות של הרצליה וכפר שמריהו, ובין היתר בתחום שדה התעופה הרצליה המתפנה - עליו אושרה תב"ע ב-2023 בשם "קריית המסלול".',
      '',
      '• בחודש מאי 2026 התכנסה ועדת התכנון ה"ותמ"ל" לצורך דיון בהפקדת התוכנית, הוחלט להפקיד את התוכנית, וכעת התוכנית נמצאת בשלב המוגדר "מילוי תנאים להפקדה".',
      '',
      'התוכנית גובלת ברחובות הבריגדה היהודית וכנפי נשרים מדרום (סמוך למרכז הבינתחומי - אוניברסיטת רייכמן), כביש 531 מצפון וכפר שמריהו / כביש 20 ממערב.',
      '',
      'הרובע החדש עתיד לכלול כ-9,640 יח"ד חדשות, כ-698,449 מ"ר של שטחי תעסוקה ומסחר, פארק רחב ידיים בדופנו המערבית של המתחם הנקשר למערכת הפארקים העירוניים מצפון ולתוכנית ההמשך של הרובע - "שכונת הפארק", עם שבילי אופניים והולכי רגל חדשים, מוסדות חינוך, פנאי ובילוי.',
      '',
      '• בתאריך 23/11/2025 פורסם כי נחתם הסכם גג בין עיריית הרצליה למדינה, הכולל בתוכו את הרובע הצפוני החדש.',
      '',
      'דגשים נוספים אודות העסקה -',
      '',
      '• גוש 6663 חלקה 18.',
      '• החלקה מיועדת בשלמות לפיתוח עירוני ומגורים - קרקע "צהובה" (לפי תמ"מ 5 - תוכנית מתאר מחוזית מאושרת) ובייעוד למגורים בבנייה רוויה לפי תוכנית המתאר הכוללנית של העיר הרצליה (הר 2530).',
      '• החלקה נמצאת בתחום רדיוס ההשפעה של תחנת המטרו "המרכז הבינתחומי" לפי תמ"א 70 המאושרת, ולכן צפויה ליהנות מאחוזי בנייה גבוהים במיוחד ביחס לחלקות אחרות בתוכנית (רח"ק) - כל תוספת הזכויות שתתקבל שייכת למשקיעי הקבוצה, ללא כל הגבלה.',
      '• כל החלקה מאוגדת בשלמות (100%) תחת הסכם שיתוף וניהול בהובלת חברת "קנדה ישראל", מה שמהווה כוח אדיר ופוזיציה חזקה אל מול השמאי ויזמי התוכנית.',
      '',
      (opts.deck === false ? 'מצ"ב חוברת משקיע' : 'מצ"ב מצגת משקיעים + חוברת משקיע') + ' עם מחשבון ההשקעה הכולל צפי ואומדנים של ההשבחה, מבוסס על המצב הסטטוטורי הנוכחי בראייה שמרנית.',
      '',
      'בברכה,'
    ];
    return { subject: SUBJECT, text: lines.join('\n') };
  }

  var api = { compose: compose, SUBJECT: SUBJECT, SUBJECT_EN: SUBJECT_EN };
  root.MAOZ_NORTH_MAIL = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
