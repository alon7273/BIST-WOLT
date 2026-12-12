/* האיזור האישי: פרטים, סטטיסטיקה, הזמנות היום ומנה אחרונה בכל קטגוריה */

startPage(function (me) {
  document.getElementById("bigAvatar").textContent = initials(me.fullName);
  document.getElementById("profileName").textContent = me.fullName;
  document.getElementById("profileSub").textContent =
    "מספר אישי " + me.personalId + " · תאריך הצטרפות " + formatDate(me.joined);

  function render() {
    const db = loadDb();
    const user = db.users[me.personalId];
    const fav = favoriteCategory(user);
    const myRatings = db.ratings.filter(function (r) {
      return r.userId === me.personalId;
    }).length;

    document.getElementById("stats").innerHTML =
      '<div class="card stat-card"><div class="value">' + user.orderCount + '</div><div class="label">הזמנות סה״כ</div></div>' +
      '<div class="card stat-card"><div class="value">' + (fav ? CATEGORIES[fav].emoji + " " + CATEGORIES[fav].label : "—") +
      '</div><div class="label">קטגוריה מועדפת</div></div>' +
      '<div class="card stat-card"><div class="value">' + myRatings + '</div><div class="label">דירוגים שפרסמתי</div></div>';

    // הזמנות היום
    const today = db.orders.filter(function (o) {
      return o.userId === me.personalId && o.date === todayStr();
    });
    const todayEl = document.getElementById("todayOrders");
    if (!today.length) {
      todayEl.innerHTML =
        '<div class="empty-state"><div class="emoji">🍽️</div><p>עוד לא הזמנת היום.</p>' +
        '<a class="btn btn-primary" href="home.html#categories">בחר מה בא לך</a></div>';
    } else {
      todayEl.innerHTML = today
        .map(function (o) {
          const g = getGroup(db, o.groupId);
          const canDelete = g && isGroupAcceptingOrders(g);
          return (
            '<article class="card order-row fade-in"><span class="emoji">' + CATEGORIES[o.category].emoji + "</span>" +
            '<div class="info"><strong>' + escapeHtml(o.summary) + "</strong>" +
            '<p class="muted small">' + (g ? 'בהזמנה "' + escapeHtml(g.name) + '" · ' + statusBadge(g.status) : "") +
            " · " + formatTime(o.createdAt) + "</p></div>" +
            (g ? '<a class="btn btn-sm" href="group.html?id=' + g.id + '">להזמנה</a>' : "") +
            (canDelete ? '<button class="btn btn-sm btn-danger" type="button" data-delete="' + o.id + '">מחק</button>' : "") +
            "</article>"
          );
        })
        .join('<div style="height:10px"></div>');
    }

    // המנה האחרונה בכל קטגוריה
    document.getElementById("lastOrders").innerHTML = Object.keys(CATEGORIES)
      .map(function (k) {
        const last = user.lastOrders[k];
        return (
          "<li><span>" + CATEGORIES[k].emoji + " " + CATEGORIES[k].label + "</span>" +
          '<span class="' + (last ? "" : "muted") + '">' + (last ? escapeHtml(last) : "עוד לא הזמנת") + "</span></li>"
        );
      })
      .join("");
  }

  document.getElementById("todayOrders").addEventListener("click", function (event) {
    const btn = event.target.closest("[data-delete]");
    if (!btn) return;
    if (!confirm("למחוק את ההזמנה?")) return;
    btn.disabled = true;
    btn.textContent = "מוחק...";
    fakeServer(function () {
      const db = loadDb();
      deleteOrder(db, btn.dataset.delete);
      saveDb(db);
    })
      .then(function () {
        toast("ההזמנה נמחקה");
        render();
      })
      .catch(function () {
        toast("שגיאה במחיקת ההזמנה", "error");
      });
  });

  document.getElementById("logoutBtn").addEventListener("click", logout);

  render();
});
