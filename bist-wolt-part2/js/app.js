/* =========================================================
   BIST WOLT – קוד משותף לכל העמודים
   נתונים (localStorage), משתמש מחובר, ניווט ופונקציות עזר
   ========================================================= */

// ---------- הגדרות ----------

const CATEGORIES = {
  shawarma: {
    label: "שווארמה",
    emoji: "🌯",
    subtitle: "פיתה או לאפה, עם כל התוספות",
    image: "https://images.unsplash.com/photo-1529006557810-274b9b2fc783",
  },
  pizza: {
    label: "פיצה",
    emoji: "🍕",
    subtitle: "מוכנה, וולקנו, או בנייה אישית",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591",
  },
  burger: {
    label: "המבורגר",
    emoji: "🍔",
    subtitle: "בדיוק כמו שאתה אוהב",
    image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd",
  },
  asian: {
    label: "אסייתי",
    emoji: "🍜",
    subtitle: "סושי, נודלס ועוד",
    image: "https://images.unsplash.com/photo-1579584425555-c3ce17fd4351",
  },
  hummus: {
    label: "חומוס",
    emoji: "🧆",
    subtitle: "מנה בצד, ממש טעים",
    image: "https://images.unsplash.com/photo-1593001874117-c99c800e3eb8",
  },
};

const HERO_IMAGE = "https://images.unsplash.com/photo-1504674900247-0877df9cc836";

const STATUS = {
  open: { label: "פתוחה", cls: "badge-open" },
  closing: { label: "נסגרת בקרוב", cls: "badge-closing" },
  finalized: { label: "הוצאה", cls: "badge-final" },
  closed: { label: "סגורה", cls: "badge-closed" },
};

const RATING_CRITERIA = [
  { key: "taste", label: "אוכל טעים" },
  { key: "delivery", label: "משלוח מהיר" },
  { key: "generosity", label: "מפנקים" },
  { key: "price", label: "מחיר" },
];

// מנה עיקרית אחת ביום לכל משתמש, וחומוס נספר בנפרד
const MAX_ACTIVE_ORDERS_PER_USER = 1;

const DB_KEY = "bistwolt-db-v1";
const SESSION_KEY = "bistwolt-session";
const DAY_CLOSED_KEY = "bistwolt-day-closed";

// מנהל מערכת (הדגמה בצד לקוח בלבד, בלי הרשאות אמיתיות): כניסה עם המספר האישי 9999
const ADMIN_ID = "9999";
const ADMIN_NAME = "מנהל מערכת";

// ---------- פונקציות עזר ----------

function imageUrl(url, width) {
  return url + "?w=" + width + "&q=70&auto=format&fit=crop";
}

function todayStr() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + mm + "-" + dd;
}

function newId(prefix) {
  return prefix + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString("he-IL");
}

function getParam(name) {
  return new URLSearchParams(location.search).get(name);
}

function statusBadge(status) {
  // כשהמנהל סגר את ההזמנות ליום, הזמנה פתוחה מוצגת כסגורה כדי לא להטעות
  if (isDayClosed() && (status === "open" || status === "closing")) status = "closed";
  const s = STATUS[status];
  return '<span class="badge ' + s.cls + '">' + s.label + "</span>";
}

function starsHtml(score) {
  const full = Math.round(score);
  let html = '<span class="stars" aria-label="' + score.toFixed(1) + ' מתוך 5">';
  for (let i = 1; i <= 5; i++) {
    html += i <= full ? "★" : '<span class="off">★</span>';
  }
  return html + "</span>";
}

function initials(name) {
  return name.trim().charAt(0);
}

// מדמה פנייה לשרת: השהיה קצרה, ואחריה הפעולה עצמה
function fakeServer(action) {
  return new Promise(function (resolve, reject) {
    setTimeout(function () {
      try {
        resolve(action());
      } catch (err) {
        reject(err);
      }
    }, 400);
  });
}

// ---------- הודעות קופצות וחלונות ----------

function toast(message, type) {
  let area = document.querySelector(".toast-area");
  if (!area) {
    area = document.createElement("div");
    area.className = "toast-area";
    area.setAttribute("role", "status");
    document.body.appendChild(area);
  }
  const el = document.createElement("div");
  el.className = "toast" + (type ? " toast-" + type : "");
  el.textContent = message;
  area.appendChild(el);
  setTimeout(function () {
    el.remove();
  }, 3000);
}

function setFieldError(fieldEl, message) {
  fieldEl.classList.toggle("has-error", Boolean(message));
  const errorEl = fieldEl.querySelector(".field-error");
  if (errorEl) errorEl.textContent = message || "";
}

// ---------- בסיס הנתונים (localStorage) ----------

function loadDb() {
  let db = null;
  try {
    db = JSON.parse(localStorage.getItem(DB_KEY));
  } catch (err) {
    db = null;
  }
  if (!db) {
    db = createSeedData();
    saveDb(db);
  } else if (db.day !== todayStr()) {
    // יום חדש: ההזמנות של אתמול נשארות בהיסטוריה, ונפתחות הזמנות לדוגמה להיום
    addDemoGroups(db);
    saveDb(db);
  }
  if (!db.users[ADMIN_ID]) {
    db.users[ADMIN_ID] = {
      personalId: ADMIN_ID,
      fullName: ADMIN_NAME,
      joined: new Date().toISOString(),
      orderCount: 0,
      categoryCounts: {},
      lastOrders: {},
    };
    saveDb(db);
  }
  return db;
}

function saveDb(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function createSeedData() {
  const db = { day: null, users: {}, groups: [], orders: [], ratings: [] };
  const joined = new Date(Date.now() - 1000 * 60 * 60 * 24 * 40).toISOString();
  [
    ["1111", "דנה כהן"],
    ["2222", "יוסי לוי"],
    ["3333", "מיכל אברהם"],
    ["4444", "עומר פרץ"],
  ].forEach(function (u) {
    db.users[u[0]] = {
      personalId: u[0],
      fullName: u[1],
      joined: joined,
      orderCount: 0,
      categoryCounts: {},
      lastOrders: {},
    };
  });

  const r = function (category, restaurant, userId, scores, text) {
    db.ratings.push({
      id: newId("r"),
      category: category,
      restaurant: restaurant,
      userId: userId,
      userName: db.users[userId].fullName,
      scores: { taste: scores[0], delivery: scores[1], generosity: scores[2], price: scores[3] },
      text: text,
      createdAt: joined,
    });
  };
  r("shawarma", "שווארמה אמיל", "1111", [5, 4, 5, 4], "לאפה ענקית, הגיע חם");
  r("shawarma", "שווארמה אמיל", "2222", [5, 3, 4, 4], "טעים, המשלוח לקח קצת זמן");
  r("shawarma", "הפינה של מוסא", "3333", [4, 4, 3, 5], "");
  r("pizza", "פיצה מיקס", "3333", [5, 5, 4, 3], "הוולקנו צ'דר שווה כל שקל");
  r("pizza", "פיצה מיקס", "4444", [4, 5, 4, 3], "");
  r("pizza", "פיצה האט באר שבע", "1111", [3, 4, 3, 4], "בסדר, לא מעבר");
  r("burger", "בורגר סאלון", "4444", [5, 3, 5, 3], "כפול עם בצל מקורמל, מושלם");
  r("asian", "נודלס בר", "2222", [4, 4, 4, 4], "");
  r("hummus", "חומוס אליהו", "1111", [5, 5, 5, 5], "הכי טוב באזור");

  addDemoGroups(db);
  return db;
}

// הזמנות קבוצתיות לדוגמה ליום הנוכחי, כדי שהאתר לא ייראה ריק
function addDemoGroups(db) {
  db.day = todayStr();
  const g1 = createGroup(db, "shawarma", "שווארמה 195", db.users["1111"]);
  placeOrder(db, g1, db.users["1111"], { bread: "לאפה", meat: "עגל", extras: ["חומוס", "חריף"] }, "לאפה עגל – חומוס, חריף");
  placeOrder(db, g1, db.users["2222"], { bread: "פיתה", meat: "הודו", extras: ["סלט", "חמוצים"] }, "פיתה הודו – סלט, חמוצים");

  const g2 = createGroup(db, "pizza", "פיצה לצוות ערב", db.users["3333"]);
  g2.status = "closing";
  placeOrder(db, g2, db.users["3333"], { pizzaType: "וולקנו צ'דר" }, "וולקנו צ'דר");
  placeOrder(db, g2, db.users["4444"], { pizzaType: "בנייה אישית", dough: "דקה", toppings: ["פטריות טריות", "זיתים שחורים"] }, "בנייה אישית, בצק דקה – פטריות טריות, זיתים שחורים");

  const g3 = createGroup(db, "hummus", "חומוס אליהו", db.users["2222"]);
  placeOrder(db, g3, db.users["2222"], { hummusType: "חומוס קומפלט", extraPitas: 1 }, "חומוס קומפלט + 1 פיתה");
}

// ---------- פעולות על הנתונים ----------

function getGroup(db, groupId) {
  return db.groups.find(function (g) {
    return g.id === groupId;
  });
}

function groupsToday(db, category) {
  return db.groups.filter(function (g) {
    return g.date === todayStr() && (!category || g.category === category);
  });
}

function ordersOfGroup(db, groupId) {
  return db.orders.filter(function (o) {
    return o.groupId === groupId;
  });
}

// המנהל סגר את כל ההזמנות להיום (נשמר לפי תאריך, ולכן נפתח מחדש מעצמו ביום חדש)
function isDayClosed() {
  return localStorage.getItem(DAY_CLOSED_KEY) === todayStr();
}

function setDayClosed(closed) {
  if (closed) localStorage.setItem(DAY_CLOSED_KEY, todayStr());
  else localStorage.removeItem(DAY_CLOSED_KEY);
}

function isAdmin(user) {
  return Boolean(user) && user.personalId === ADMIN_ID;
}

function isGroupAcceptingOrders(group) {
  return !isDayClosed() && (group.status === "open" || group.status === "closing");
}

function trackOf(category) {
  return category === "hummus" ? "hummus" : "main";
}

// מנות של המשתמש היום באותו "מסלול" (עיקרית או חומוס)
function findActiveOrders(db, userId, category) {
  return db.orders.filter(function (o) {
    return o.userId === userId && o.date === todayStr() && trackOf(o.category) === trackOf(category);
  });
}

function createGroup(db, category, name, owner) {
  const group = {
    id: newId("g"),
    category: category,
    name: name,
    ownerId: owner.personalId,
    ownerName: owner.fullName,
    status: "open",
    participants: [owner.personalId],
    date: todayStr(),
    createdAt: new Date().toISOString(),
  };
  db.groups.push(group);
  return group;
}

function placeOrder(db, group, user, details, summary) {
  const order = {
    id: newId("o"),
    groupId: group.id,
    category: group.category,
    userId: user.personalId,
    userName: user.fullName,
    details: details,
    summary: summary,
    date: todayStr(),
    createdAt: new Date().toISOString(),
  };
  db.orders.push(order);
  if (group.participants.indexOf(user.personalId) === -1) {
    group.participants.push(user.personalId);
  }
  const u = db.users[user.personalId];
  u.orderCount += 1;
  u.categoryCounts[group.category] = (u.categoryCounts[group.category] || 0) + 1;
  u.lastOrders[group.category] = summary;
  return order;
}

function deleteOrder(db, orderId) {
  db.orders = db.orders.filter(function (o) {
    return o.id !== orderId;
  });
}

function favoriteCategory(user) {
  let best = null;
  Object.keys(user.categoryCounts).forEach(function (cat) {
    if (!best || user.categoryCounts[cat] > user.categoryCounts[best]) best = cat;
  });
  return best;
}

// ממוצעי דירוג לכל מסעדה בקטגוריה, מהגבוה לנמוך
function restaurantStats(db, category) {
  const map = {};
  db.ratings
    .filter(function (r) {
      return !category || r.category === category;
    })
    .forEach(function (r) {
      const key = r.category + "|" + r.restaurant;
      if (!map[key]) {
        map[key] = { category: r.category, restaurant: r.restaurant, ratings: [], criteria: {} };
      }
      map[key].ratings.push(r);
    });

  return Object.values(map)
    .map(function (s) {
      let total = 0;
      RATING_CRITERIA.forEach(function (c) {
        const sum = s.ratings.reduce(function (acc, r) {
          return acc + r.scores[c.key];
        }, 0);
        s.criteria[c.key] = sum / s.ratings.length;
        total += s.criteria[c.key];
      });
      s.average = total / RATING_CRITERIA.length;
      return s;
    })
    .sort(function (a, b) {
      return b.average - a.average;
    });
}

// ---------- משתמש מחובר ----------

function getCurrentUser() {
  let personalId = null;
  try {
    personalId = localStorage.getItem(SESSION_KEY);
  } catch (err) {
    personalId = null;
  }
  if (!personalId) return null;
  return loadDb().users[personalId] || null;
}

function logout() {
  localStorage.removeItem(SESSION_KEY);
  location.href = "index.html";
}

// ---------- אתחול עמוד ----------

// כל עמוד פנימי קורא ל-startPage עם פונקציית האתחול שלו
function startPage(initFn) {
  const me = getCurrentUser();
  if (!me) {
    location.href = "index.html";
    return;
  }
  setupHeader(me);
  initFn(me);
}

function setupHeader(me) {
  const page = document.body.dataset.page;
  document.querySelectorAll(".main-nav a").forEach(function (link) {
    if (link.dataset.page === page) {
      link.classList.add("active");
      link.setAttribute("aria-current", "page");
    }
  });

  const userChip = document.getElementById("userChip");
  if (userChip) {
    userChip.innerHTML =
      '<span class="avatar">' + escapeHtml(initials(me.fullName)) + "</span>" + escapeHtml(me.fullName);
  }

  // הודעה לכל המשתמשים כשהמנהל סגר את ההזמנות ליום
  const mainEl = document.querySelector("main");
  if (mainEl && isDayClosed() && page !== "admin") {
    const note = document.createElement("div");
    note.className = "notice";
    note.setAttribute("role", "status");
    note.textContent = "ההזמנות נסגרו להיום ע״י המנהל. אי אפשר לפתוח הזמנה חדשה או להוסיף מנות עד שייפתחו מחדש.";
    mainEl.insertBefore(note, mainEl.firstChild);
  }

  // קישור ניהול, מוצג למנהל מערכת בלבד
  if (isAdmin(me)) {
    const list = document.querySelector(".main-nav ul");
    if (list && !list.querySelector('[data-page="admin"]')) {
      const li = document.createElement("li");
      li.innerHTML = '<a href="admin.html" data-page="admin">ניהול</a>';
      list.appendChild(li);
      if (page === "admin") {
        li.firstChild.classList.add("active");
        li.firstChild.setAttribute("aria-current", "page");
      }
    }
  }

  // תפריט מתקפל בטלפון
  const toggle = document.getElementById("menuToggle");
  const nav = document.getElementById("mainNav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      const isOpen = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(isOpen));
      toggle.textContent = isOpen ? "✕ סגור" : "☰ תפריט";
    });
  }
}

// כרטיס הזמנה קבוצתית – משותף לדף הבית, לדף הקטגוריה ולהזמנות הפעילות
function groupCardHtml(db, group, me) {
  const cat = CATEGORIES[group.category];
  const count = ordersOfGroup(db, group.id).length;
  const joined = group.participants.indexOf(me.personalId) !== -1;
  let action;
  if (joined) {
    action = '<a class="btn btn-sm" href="group.html?id=' + group.id + '">כניסה להזמנה</a>';
  } else if (isGroupAcceptingOrders(group)) {
    action = '<a class="btn btn-sm btn-primary" href="group.html?id=' + group.id + '&join=1">הצטרף</a>';
  } else {
    action = '<a class="btn btn-sm" href="group.html?id=' + group.id + '">צפייה</a>';
  }
  return (
    '<article class="card group-card fade-in">' +
    '<div class="group-card-top"><h3>' + cat.emoji + " " + escapeHtml(group.name) + "</h3>" +
    statusBadge(group.status) + "</div>" +
    '<p class="group-meta">נפתחה ע״י ' + escapeHtml(group.ownerName) + " · " + formatTime(group.createdAt) +
    " · " + count + " מנות</p>" +
    action +
    "</article>"
  );
}
