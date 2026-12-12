/* הזמנות פעילות: כל ההזמנות הקבוצתיות של היום, עם סינון לפי קטגוריה */

startPage(function (me) {
  const filter = document.getElementById("catFilter");
  const grid = document.getElementById("allGroups");
  let current = "all";

  function render() {
    const db = loadDb();
    const groups = groupsToday(db);

    filter.innerHTML = [["all", "הכל (" + groups.length + ")"]]
      .concat(
        Object.keys(CATEGORIES).map(function (k) {
          const n = groups.filter(function (g) {
            return g.category === k;
          }).length;
          return [k, CATEGORIES[k].emoji + " " + CATEGORIES[k].label + " (" + n + ")"];
        })
      )
      .map(function (t) {
        return '<button class="chip' + (t[0] === current ? " selected" : "") + '" type="button" data-cat="' + t[0] + '">' + t[1] + "</button>";
      })
      .join("");

    const shown = groups
      .filter(function (g) {
        return current === "all" || g.category === current;
      })
      // הזמנות פתוחות קודם
      .sort(function (a, b) {
        return isGroupAcceptingOrders(b) - isGroupAcceptingOrders(a);
      });

    grid.innerHTML = shown.length
      ? shown
          .map(function (g) {
            return groupCardHtml(db, g, me);
          })
          .join("")
      : '<div class="empty-state" style="grid-column:1/-1"><div class="emoji">🍽️</div><p>אין הזמנות כרגע.</p>' +
        '<a class="btn btn-primary" href="home.html#categories">פתח הזמנה חדשה</a></div>';
  }

  filter.addEventListener("click", function (event) {
    const chip = event.target.closest("[data-cat]");
    if (!chip) return;
    current = chip.dataset.cat;
    render();
  });

  window.addEventListener("storage", function (event) {
    if (event.key === DB_KEY) render();
  });

  render();
});
