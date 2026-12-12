/* =========================================================
   תפריטי הקטגוריות: אילו שדות מופיעים בטופס ההזמנה של כל קטגוריה,
   ואיך בונים מהבחירות שורת תיאור אחידה למסעדה
   סוגי שדות: single (צ'יפ אחד), multi (כמה צ'יפים), text (טקסט חובה),
   notes (הערות רשות), stepper (מונה כמות)
   ========================================================= */

const PREMADE_PIZZAS = ["קרניבור מיקס", "ישראלי מיקס", "בקרנה מיקס", "צ'יזי מיקס", "וג'י מיקס", "יווני מיקס"];
const VOLCANO_PIZZAS = ["וולקנו צ'דר", "וולקנו רוזה", "וולקנו קאצ'ו א פפה"];
const CUSTOM_PIZZA = "בנייה אישית";

function isCustomPizza(values) {
  return values.pizzaType === CUSTOM_PIZZA;
}

function withNotes(text, values) {
  return values.notes ? text + " (" + values.notes + ")" : text;
}

function withQuantity(text, values) {
  return values.quantity > 1 ? values.quantity + " × " + text : text;
}

const MENUS = {
  shawarma: {
    fields: [
      { key: "bread", type: "single", label: "סוג לחם", required: true, options: ["פיתה", "לאפה"] },
      { key: "meat", type: "single", label: "סוג בשר", required: true, options: ["עגל", "הודו", "מעורב"] },
      {
        key: "extras",
        type: "multi",
        label: "תוספות",
        options: ["חומוס", "חריף", "שום", "לימון", "כרוב לבן", "כרוב סגול", "חמוצים", "סלט", "חציל", "בצל", "סלט טורקי", "צ'יפס בפנים"],
      },
      { key: "notes", type: "notes", label: "משהו נוסף?", placeholder: 'לדוגמה: "בא לי פטרוזיליה" – כל דבר שלא ברשימה' },
    ],
    summary: function (v) {
      let text = v.bread + " " + v.meat;
      if (v.extras.length) text += " – " + v.extras.join(", ");
      return withNotes(text, v);
    },
  },

  pizza: {
    fields: [
      { key: "pizzaType", type: "single", label: "איזו פיצה?", required: true, options: PREMADE_PIZZAS.concat(VOLCANO_PIZZAS, [CUSTOM_PIZZA]) },
      { key: "dough", type: "single", label: "סוג בצק", required: true, options: ["עבה", "דקה"], showIf: isCustomPizza },
      {
        key: "toppings",
        type: "multi",
        label: "תוספות",
        options: ["פפרוני", "חזה בקר", "קבנוס", "גבינה בולגרית", "פרמזן", "גבינת עיזים", "זיתים ירוקים", "זיתים שחורים", "תירס", "בצל", "פטריות טריות", "פלפל חריף", "אננס", "טונה"],
        showIf: isCustomPizza,
      },
      { key: "notes", type: "notes", label: "הערות", placeholder: "לדוגמה: חצי בלי בצל" },
    ],
    summary: function (v) {
      let text = v.pizzaType;
      if (isCustomPizza(v)) {
        text += ", בצק " + v.dough;
        if (v.toppings.length) text += " – " + v.toppings.join(", ");
      }
      return withNotes(text, v);
    },
  },

  burger: {
    fields: [
      { key: "text", type: "text", label: "מה להזמין?", required: true, placeholder: 'לדוגמה: "המבורגר כפול בלי בצל ועם תוספת רוטב"' },
      { key: "quantity", type: "stepper", label: "כמות", min: 1, max: 5 },
    ],
    summary: function (v) {
      return withQuantity(v.text, v);
    },
  },

  asian: {
    fields: [
      { key: "text", type: "text", label: "מה להזמין?", required: true, placeholder: 'לדוגמה: "קומבו סושי 18 חתיכות"' },
      { key: "quantity", type: "stepper", label: "כמות", min: 1, max: 5 },
    ],
    summary: function (v) {
      return withQuantity(v.text, v);
    },
  },

  hummus: {
    fields: [
      { key: "hummusType", type: "single", label: "סוג מנה", required: true, options: ["מנת חומוס", "חומוס קומפלט"] },
      { key: "extraPitas", type: "stepper", label: "תוספת פיתות", min: 0, max: 5 },
      { key: "extraHummus", type: "stepper", label: "תוספת חומוס", min: 0, max: 3 },
      { key: "addons", type: "multi", label: "תוספות נוספות", options: ["סלט", "ביצה קשה", "זיתים"] },
      { key: "notes", type: "notes", label: "הערות", placeholder: "לדוגמה: בלי פטרוזיליה" },
    ],
    summary: function (v) {
      let text = v.hummusType;
      if (v.extraPitas) text += " + " + v.extraPitas + (v.extraPitas === 1 ? " פיתה" : " פיתות");
      if (v.extraHummus) text += " + " + v.extraHummus + " תוספת חומוס";
      if (v.addons.length) text += " – " + v.addons.join(", ");
      return withNotes(text, v);
    },
  },
};

// ערכי התחלה ריקים לטופס
function emptyValues(menu) {
  const values = {};
  menu.fields.forEach(function (f) {
    if (f.type === "multi") values[f.key] = [];
    else if (f.type === "stepper") values[f.key] = f.min;
    else if (f.type === "single") values[f.key] = null;
    else values[f.key] = "";
  });
  return values;
}

function isFieldVisible(field, values) {
  return !field.showIf || field.showIf(values);
}

// בדיקת הטופס: מחזירה אובייקט { key: הודעת שגיאה } רק לשדות עם בעיה
function validateMenu(menu, values) {
  const errors = {};
  menu.fields.forEach(function (f) {
    if (!isFieldVisible(f, values)) return;
    if (f.type === "single" && f.required && !values[f.key]) {
      errors[f.key] = "נא לבחור " + f.label.replace("?", "");
    }
    if (f.type === "text") {
      const text = values[f.key].trim();
      if (text === "") errors[f.key] = "נא לכתוב מה להזמין";
      else if (text.length < 3) errors[f.key] = "התיאור קצר מדי (לפחות 3 תווים)";
      else if (text.length > 150) errors[f.key] = "התיאור ארוך מדי (עד 150 תווים)";
    }
    if (f.type === "notes" && values[f.key].length > 120) {
      errors[f.key] = "ההערה ארוכה מדי (עד 120 תווים)";
    }
    if (f.type === "stepper" && (values[f.key] < f.min || values[f.key] > f.max)) {
      errors[f.key] = "כמות לא תקינה";
    }
  });
  return errors;
}
