/* עמוד דירוגים: סינון לפי קטגוריה, מיון, פירוט מסעדה, וטופס דירוג */

startPage(function (me) {
  const tabs = document.getElementById("categoryTabs");
  const list = document.getElementById("restaurantList");
  const sortSelect = document.getElementById("sortSelect");

  let currentCat = CATEGORIES[getParam("cat")] ? getParam("cat") : "all";
  let openKey = null; // המסעדה שהפירוט שלה פתוח

  // ---------- לשוניות קטגוריה ----------

  function renderTabs() {
    const items = [["all", "הכל"]].concat(
      Object.keys(CATEGORIES).map(function (k) {
        return [k, CATEGORIES[k].emoji + " " + CATEGORIES[k].label];
      })
    );
    tabs.innerHTML = items
      .map(function (t) {
        const on = t[0] === currentCat;
        return (
          '<button class="chip' + (on ? " selected" : "") + '" type="button" role="tab" aria-selected="' + on +
          '" data-cat="' + t[0] + '">' + t[1] + "</button>"
        );
      })
      .join("");
  }

  tabs.addEventListener("click", function (event) {
    const tab = event.target.closest("[data-cat]");
    if (!tab) return;
    currentCat = tab.dataset.cat;
    openKey = null;
    renderTabs();
    renderList();
  });

  sortSelect.addEventListener("change", renderList);

  // ---------- רשימת מסעדות ----------

  function renderList() {
    const db = loadDb();
    const sortBy = sortSelect.value;
    const stats = restaurantStats(db, currentCat === "all" ? null : currentCat);

    stats.sort(function (a, b) {
      if (sortBy === "average") return b.average - a.average;
      if (sortBy === "count") return b.ratings.length - a.ratings.length;
      return b.criteria[sortBy] - a.criteria[sortBy];
    });

    if (!stats.length) {
      list.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1"><div class="emoji">⭐</div>' +
        "<h3>עדיין אין דירוגים בקטגוריה הזו</h3><p>הזמנתם לאחרונה? ספרו לצוות איך היה.</p>" +
        '<button class="btn btn-primary" type="button" data-action="add">דרג מסעדה</button></div>';
      return;
    }

    list.innerHTML = stats
      .map(function (s) {
        const key = s.category + "|" + s.restaurant;
        const bars = RATING_CRITERIA.map(function (c) {
          const val = s.criteria[c.key];
          return (
            '<div class="bar-row"><span>' + c.label + '</span><div class="bar"><span style="width:' +
            (val / 5) * 100 + '%"></span></div><span>' + val.toFixed(1) + "</span></div>"
          );
        }).join("");

        const reviews = s.ratings
          .map(function (r) {
            const avg = RATING_CRITERIA.reduce(function (acc, c) {
              return acc + r.scores[c.key];
            }, 0) / RATING_CRITERIA.length;
            const mine = r.userId === me.personalId;
            return (
              '<div class="review"><div class="review-top"><strong>' + escapeHtml(r.userName) + "</strong>" +
              starsHtml(avg) + "</div>" +
              (r.text ? "<p>" + escapeHtml(r.text) + "</p>" : '<p class="muted small">ללא חוות דעת</p>') +
              (mine
                ? '<div class="form-actions"><button class="btn btn-sm" type="button" data-edit="' + r.id +
                  '">עריכה</button><button class="btn btn-sm btn-danger" type="button" data-delete="' + r.id +
                  '">מחק</button></div>'
                : "") +
              "</div>"
            );
          })
          .join("");

        return (
          '<article class="card restaurant-card fade-in' + (openKey === key ? " open" : "") + '" data-key="' +
          escapeHtml(key) + '" tabindex="0" aria-expanded="' + (openKey === key) + '">' +
          '<div class="restaurant-head"><div><h3>' + escapeHtml(s.restaurant) + "</h3>" +
          '<p class="group-meta">' + CATEGORIES[s.category].emoji + " " + CATEGORIES[s.category].label +
          " · " + s.ratings.length + " דירוגים</p>" + starsHtml(s.average) + "</div>" +
          '<span class="score-big">' + s.average.toFixed(1) + "</span></div>" +
          '<div class="restaurant-details">' + bars + reviews + "</div></article>"
        );
      })
      .join("");
  }

  // פתיחה וסגירה של פירוט מסעדה, ופעולות על הדירוג שלי
  list.addEventListener("click", function (event) {
    if (event.target.closest('[data-action="add"]')) {
      openRatingDialog(null);
      return;
    }
    const editBtn = event.target.closest("[data-edit]");
    if (editBtn) {
      openRatingDialog(editBtn.dataset.edit);
      return;
    }
    const deleteBtn = event.target.closest("[data-delete]");
    if (deleteBtn) {
      if (!confirm("למחוק את הדירוג שלך?")) return;
      const db = loadDb();
      db.ratings = db.ratings.filter(function (r) {
        return r.id !== deleteBtn.dataset.delete;
      });
      saveDb(db);
      toast("הדירוג נמחק");
      renderList();
      return;
    }
    const card = event.target.closest(".restaurant-card");
    if (card) {
      openKey = openKey === card.dataset.key ? null : card.dataset.key;
      renderList();
    }
  });

  list.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && event.target.classList.contains("restaurant-card")) event.target.click();
  });

  // ---------- טופס דירוג ----------

  const dialog = document.getElementById("ratingDialog");
  const form = document.getElementById("ratingForm");
  const catSelect = document.getElementById("ratingCategory");
  const nameInput = document.getElementById("restaurantName");
  const textInput = document.getElementById("reviewText");
  const starInputs = document.getElementById("starInputs");
  const submitBtn = document.getElementById("ratingSubmit");
  let scores = {};
  let editingId = null;

  catSelect.innerHTML =
    '<option value="">בחר קטגוריה</option>' +
    Object.keys(CATEGORIES)
      .map(function (k) {
        return '<option value="' + k + '">' + CATEGORIES[k].emoji + " " + CATEGORIES[k].label + "</option>";
      })
      .join("");

  function renderStarInputs() {
    starInputs.innerHTML = RATING_CRITERIA.map(function (c) {
      let stars = "";
      // row-reverse ב-CSS, לכן הכוכבים נבנים מ-5 ל-1
      for (let i = 5; i >= 1; i--) {
        stars +=
          '<button type="button" class="' + (scores[c.key] >= i ? "on" : "") + '" data-criterion="' + c.key +
          '" data-score="' + i + '" aria-label="' + c.label + " " + i + '">★</button>';
      }
      return '<div class="criteria-row"><span>' + c.label + '</span><div class="star-input">' + stars + "</div></div>";
    }).join("");
  }

  starInputs.addEventListener("click", function (event) {
    const star = event.target.closest("[data-criterion]");
    if (!star) return;
    scores[star.dataset.criterion] = Number(star.dataset.score);
    renderStarInputs();
    if (document.getElementById("scoresField").classList.contains("has-error")) validateForm();
  });

  // רשימת מסעדות קיימות להשלמה אוטומטית, לפי הקטגוריה שנבחרה
  function updateRestaurantOptions() {
    const names = restaurantStats(loadDb(), catSelect.value || null).map(function (s) {
      return s.restaurant;
    });
    document.getElementById("restaurantOptions").innerHTML = names
      .map(function (n) {
        return '<option value="' + escapeHtml(n) + '">';
      })
      .join("");
  }

  catSelect.addEventListener("change", updateRestaurantOptions);

  textInput.addEventListener("input", function () {
    document.getElementById("textCounter").textContent = textInput.value.length;
  });

  function openRatingDialog(ratingId) {
    form.reset();
    scores = {};
    editingId = ratingId;
    document.querySelectorAll("#ratingForm .field").forEach(function (f) {
      setFieldError(f, "");
    });

    if (ratingId) {
      const r = loadDb().ratings.find(function (x) {
        return x.id === ratingId;
      });
      catSelect.value = r.category;
      nameInput.value = r.restaurant;
      textInput.value = r.text;
      scores = Object.assign({}, r.scores);
      document.getElementById("ratingTitle").textContent = "עריכת דירוג";
    } else {
      catSelect.value = currentCat === "all" ? "" : currentCat;
      document.getElementById("ratingTitle").textContent = "דירוג מסעדה חדש";
    }
    document.getElementById("textCounter").textContent = textInput.value.length;
    updateRestaurantOptions();
    renderStarInputs();
    dialog.showModal();
  }

  function validateForm() {
    const name = nameInput.value.trim();
    const errors = {
      catField: catSelect.value ? "" : "נא לבחור קטגוריה",
      restField: name === "" ? "נא להזין שם מסעדה" : name.length < 2 ? "שם המסעדה קצר מדי" : "",
      scoresField: RATING_CRITERIA.every(function (c) {
        return scores[c.key];
      })
        ? ""
        : "נא לדרג את כל 4 הקריטריונים",
      textField: textInput.value.length > 300 ? "חוות הדעת ארוכה מדי (עד 300 תווים)" : "",
    };
    Object.keys(errors).forEach(function (id) {
      setFieldError(document.getElementById(id), errors[id]);
    });
    return Object.values(errors).every(function (e) {
      return e === "";
    });
  }

  document.getElementById("addRatingBtn").addEventListener("click", function () {
    openRatingDialog(null);
  });
  document.getElementById("ratingCancel").addEventListener("click", function () {
    dialog.close();
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (!validateForm()) return;

    submitBtn.disabled = true;
    submitBtn.textContent = "מעדכן...";
    const data = {
      category: catSelect.value,
      restaurant: nameInput.value.trim().replace(/\s+/g, " "),
      scores: Object.assign({}, scores),
      text: textInput.value.trim(),
    };

    fakeServer(function () {
      const db = loadDb();
      // לכל משתמש דירוג אחד למסעדה – דירוג חוזר מעדכן את הקודם
      let existing = db.ratings.find(function (r) {
        return editingId ? r.id === editingId : r.userId === me.personalId && r.category === data.category && r.restaurant === data.restaurant;
      });
      const updated = Boolean(existing);
      if (!existing) {
        existing = { id: newId("r"), userId: me.personalId, userName: me.fullName, createdAt: new Date().toISOString() };
        db.ratings.push(existing);
      }
      Object.assign(existing, data);
      saveDb(db);
      return updated;
    }).then(function (updated) {
      dialog.close();
      submitBtn.disabled = false;
      submitBtn.textContent = "פרסום דירוג";
      toast(updated ? "הדירוג עודכן ✓" : "הדירוג פורסם, תודה! ⭐", "success");
      currentCat = data.category;
      openKey = data.category + "|" + data.restaurant;
      renderTabs();
      renderList();
    });
  });

  renderTabs();
  renderList();
});
