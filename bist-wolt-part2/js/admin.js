/* ניהול למנהלים: סגירה ופתיחה של ההזמנות ליום, איפוס ומחיקת הזמנות (הדגמה בצד לקוח) */

startPage(function (me) {
  const root = document.getElementById("adminRoot");

  if (!isAdmin(me)) {
    root.innerHTML =
      '<div class="notice">העמוד מיועד למנהלי מערכת בלבד. (להדגמה: כניסה עם המספר האישי ' + ADMIN_ID + ")</div>";
    return;
  }

  function render() {
    const db = loadDb();
    const closed = isDayClosed();
    const groups = groupsToday(db);

    let html =
      '<section class="card"><div class="card-body">' +
      '<div class="group-card-top"><h2 style="margin:0">הזמנות היום</h2>' +
      '<span class="badge ' + (closed ? "badge-closed" : "badge-open") + '">' + (closed ? "סגורות" : "פתוחות") + "</span></div>" +
      '<p class="muted small" style="margin:8px 0 16px">' +
      (closed ? "המשתתפים רואים \"ההזמנות נסגרו\" ולא יכולים להוסיף מנות או לפתוח הזמנה חדשה." : "המשתתפים יכולים לפתוח הזמנות ולשלוח מנות.") +
      "</p>" +
      '<div class="form-actions">' +
      '<button class="btn ' + (closed ? "btn-primary" : "") + '" type="button" data-admin="toggle">' + (closed ? "🔓 פתח את ההזמנות ליום" : "🔒 סגור את ההזמנות ליום") + "</button>" +
      '<button class="btn btn-danger" type="button" data-admin="reset">♻️ איפוס הזמנות היום</button>' +
      "</div></div></section>";

    html += '<section class="section"><div class="section-head"><h2>הזמנות קבוצתיות (' + groups.length + ")</h2></div>";
    if (!groups.length) {
      html += '<div class="empty-state"><div class="emoji">🍽️</div><p>אין הזמנות היום.</p></div>';
    } else {
      html += '<div class="grid admin-grid">' + groups.map(function (g) {
        const orders = ordersOfGroup(db, g.id);
        return '<article class="card group-card"><div class="group-card-top"><h3>' + CATEGORIES[g.category].emoji + " " + escapeHtml(g.name) + "</h3>" + statusBadge(g.status) + "</div>" +
          '<p class="group-meta">נפתחה ע״י ' + escapeHtml(g.ownerName) + " · " + orders.length + " מנות</p>" +
          (orders.length
            ? '<ul class="muted small" style="padding-inline-start:18px;margin:0 0 12px">' + orders.map(function (o) {
                return "<li>" + escapeHtml(o.userName) + ": " + escapeHtml(o.summary) +
                  ' <button class="btn btn-sm btn-danger" type="button" data-admin="delorder" data-id="' + o.id + '">מחק מנה</button></li>';
              }).join("") + "</ul>"
            : "") +
          '<div class="form-actions"><a class="btn btn-sm" href="group.html?id=' + g.id + '">צפייה</a>' +
          '<button class="btn btn-sm btn-danger" type="button" data-admin="delgroup" data-id="' + g.id + '">מחק הזמנה</button></div></article>';
      }).join("") + "</div>";
    }
    root.innerHTML = html + "</section>";
  }

  function removeGroup(db, id) {
    ordersOfGroup(db, id).forEach(function (o) {
      deleteOrder(db, o.id);
    });
    db.groups = db.groups.filter(function (g) {
      return g.id !== id;
    });
  }

  root.addEventListener("click", function (event) {
    const btn = event.target.closest("[data-admin]");
    if (!btn) return;
    const action = btn.dataset.admin;
    const db = loadDb();

    if (action === "toggle") {
      const nowClosed = !isDayClosed();
      setDayClosed(nowClosed);
      toast(nowClosed ? "ההזמנות נסגרו ליום" : "ההזמנות נפתחו מחדש", "success");
    } else if (action === "reset") {
      if (!confirm("לאפס את כל ההזמנות של היום? כל ההזמנות הקבוצתיות והמנות של היום יימחקו.")) return;
      groupsToday(db).map(function (g) { return g.id; }).forEach(function (id) {
        removeGroup(db, id);
      });
      saveDb(db);
      setDayClosed(false);
      toast("ההזמנות אופסו", "success");
    } else if (action === "delgroup") {
      if (!confirm("למחוק את ההזמנה הקבוצתית וכל המנות שבה?")) return;
      removeGroup(db, btn.dataset.id);
      saveDb(db);
      toast("ההזמנה נמחקה", "success");
    } else if (action === "delorder") {
      if (!confirm("למחוק את המנה?")) return;
      deleteOrder(db, btn.dataset.id);
      saveDb(db);
      toast("המנה נמחקה", "success");
    }
    render();
  });

  window.addEventListener("storage", function (event) {
    if (event.key === DB_KEY || event.key === DAY_CLOSED_KEY) render();
  });

  render();
});
