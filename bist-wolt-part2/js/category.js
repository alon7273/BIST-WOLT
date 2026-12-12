/* דף קטגוריה: רשימת ההזמנות הקבוצתיות של היום, סינון, ופתיחת הזמנה חדשה */

startPage(function (me) {
  const catKey = getParam("cat");
  const cat = CATEGORIES[catKey];
  if (!cat) {
    location.href = "home.html";
    return;
  }

  document.title = "BIST WOLT – " + cat.label;
  document.getElementById("catTitle").textContent = cat.emoji + " " + cat.label;
  document.getElementById("catSubtitle").textContent = cat.subtitle;
  document.getElementById("catHero").style.backgroundImage = "url('" + imageUrl(cat.image, 1400) + "')";

  const list = document.getElementById("groupList");
  const searchInput = document.getElementById("searchInput");
  const statusFilter = document.getElementById("statusFilter");
  let statusMode = "all";

  // ---------- רשימה וסינון ----------

  function renderList() {
    const db = loadDb();
    const query = searchInput.value.trim();
    const all = groupsToday(db, catKey);
    const shown = all.filter(function (g) {
      if (statusMode === "active" && !isGroupAcceptingOrders(g)) return false;
      if (statusMode === "done" && isGroupAcceptingOrders(g)) return false;
      return !query || g.name.indexOf(query) !== -1 || g.ownerName.indexOf(query) !== -1;
    });

    document.getElementById("resultCount").textContent = "מוצגות " + shown.length + " מתוך " + all.length;

    if (!all.length) {
      list.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1"><div class="emoji">' + cat.emoji + "</div>" +
        "<h3>אין עדיין הזמנה פתוחה</h3><p>אפשר לפתוח הזמנה חדשה ולשלוח לחברים.</p>" +
        '<button class="btn btn-primary" type="button" data-action="new">פתיחת הזמנה</button></div>';
      return;
    }
    if (!shown.length) {
      list.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1"><p>לא נמצאו הזמנות שמתאימות לחיפוש.</p></div>';
      return;
    }
    list.innerHTML = shown
      .map(function (g) {
        return groupCardHtml(db, g, me);
      })
      .join("");
  }

  searchInput.addEventListener("input", renderList);

  statusFilter.addEventListener("click", function (event) {
    const chip = event.target.closest(".chip");
    if (!chip) return;
    statusMode = chip.dataset.status;
    statusFilter.querySelectorAll(".chip").forEach(function (c) {
      c.classList.toggle("selected", c === chip);
    });
    renderList();
  });

  // ---------- פתיחת הזמנה חדשה ----------

  const dialog = document.getElementById("newGroupDialog");
  const form = document.getElementById("newGroupForm");
  const nameInput = document.getElementById("groupName");
  const nameField = document.getElementById("groupNameField");
  const counter = document.getElementById("nameCounter");
  const createBtn = document.getElementById("createBtn");

  function openDialog() {
    form.reset();
    counter.textContent = "0";
    setFieldError(nameField, "");
    dialog.showModal();
    nameInput.focus();
  }

  function validateGroupName(name) {
    if (name === "") return "נא להזין שם להזמנה";
    if (name.length < 2) return "השם קצר מדי (לפחות 2 תווים)";
    const taken = groupsToday(loadDb(), catKey).some(function (g) {
      return isGroupAcceptingOrders(g) && g.name === name;
    });
    if (taken) return "כבר יש היום הזמנה פתוחה בשם הזה";
    return "";
  }

  document.getElementById("newGroupBtn").addEventListener("click", function () {
    if (isDayClosed()) {
      toast("ההזמנות נסגרו", "error");
      return;
    }
    openDialog();
  });
  list.addEventListener("click", function (event) {
    if (event.target.closest('[data-action="new"]')) openDialog();
  });
  document.getElementById("cancelDialog").addEventListener("click", function () {
    dialog.close();
  });

  nameInput.addEventListener("input", function () {
    counter.textContent = nameInput.value.length;
    if (nameField.classList.contains("has-error")) setFieldError(nameField, validateGroupName(nameInput.value.trim()));
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    const name = nameInput.value.trim();
    const error = validateGroupName(name);
    setFieldError(nameField, error);
    if (error) return;

    if (isDayClosed()) {
      toast("ההזמנות נסגרו", "error");
      return;
    }

    createBtn.disabled = true;
    createBtn.textContent = "יוצר...";
    fakeServer(function () {
      const db = loadDb();
      const group = createGroup(db, catKey, name, me);
      saveDb(db);
      return group;
    })
      .then(function (group) {
        toast("ההזמנה הקבוצתית נפתחה! 🎉", "success");
        location.href = "group.html?id=" + group.id;
      })
      .catch(function () {
        toast("לא הצלחנו לפתוח את ההזמנה. נסה שוב.", "error");
        createBtn.disabled = false;
        createBtn.textContent = "פתיחת הזמנה";
      });
  });

  renderList();
});
