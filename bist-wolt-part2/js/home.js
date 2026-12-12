/* דף הבית: ברכה, קטגוריות עם מונים, הזמנות פעילות ומסעדות מובילות */

startPage(function (me) {
  const db = loadDb();

  document.getElementById("heroName").textContent = me.fullName.split(" ")[0];
  document.getElementById("hero").style.backgroundImage = "url('" + imageUrl(HERO_IMAGE, 1400) + "')";

  // כרטיסי קטגוריה עם מספר ההזמנות הפתוחות בכל אחת
  const active = groupsToday(db).filter(isGroupAcceptingOrders);
  const grid = document.getElementById("categoryGrid");
  grid.innerHTML = Object.keys(CATEGORIES)
    .map(function (key) {
      const cat = CATEGORIES[key];
      const count = active.filter(function (g) {
        return g.category === key;
      }).length;
      return (
        '<a class="card category-card fade-in" href="category.html?cat=' + key + '">' +
        '<img src="' + imageUrl(cat.image, 600) + '" alt="" loading="lazy">' +
        '<div class="cat-info"><h3>' + cat.emoji + " " + cat.label + "</h3>" +
        '<p class="muted small">' + cat.subtitle + "</p>" +
        '<p class="small" style="margin-top:6px">' +
        (count ? '<span class="badge badge-open">' + count + " הזמנות פעילות</span>" : '<span class="badge badge-closed">אין הזמנה פתוחה</span>') +
        "</p></div></a>"
      );
    })
    .join("");

  document.getElementById("todayCount").textContent =
    "היום: " + active.length + " הזמנות קבוצתיות פתוחות";

  // אזור ההזמנות הפעילות מוצג רק כשיש הזמנה פתוחה
  if (active.length) {
    document.getElementById("activeSection").hidden = false;
    document.getElementById("activeGrid").innerHTML = active
      .slice(0, 3)
      .map(function (g) {
        return groupCardHtml(db, g, me);
      })
      .join("");
  }

  // 3 המסעדות המדורגות ביותר מכל הקטגוריות
  const top = restaurantStats(db).slice(0, 3);
  document.getElementById("topRestaurants").innerHTML = top
    .map(function (s, i) {
      return (
        '<a class="card group-card fade-in" href="ratings.html?cat=' + s.category + '">' +
        '<div class="group-card-top"><h3>' + ["🥇", "🥈", "🥉"][i] + " " + escapeHtml(s.restaurant) + "</h3>" +
        '<span class="score-big">' + s.average.toFixed(1) + "</span></div>" +
        "<p>" + starsHtml(s.average) + "</p>" +
        '<p class="group-meta">' + CATEGORIES[s.category].emoji + " " + CATEGORIES[s.category].label +
        " · " + s.ratings.length + " דירוגים</p></a>"
      );
    })
    .join("");
});
