/* =========================================================
   דף הזמנה קבוצתית – השירות המרכזי
   טופס בחירת מנה, רשימת משתתפים, כלים לבעל ההזמנה וסיכום להעתקה
   ========================================================= */

startPage(function (me) {
  const groupId = getParam("id");
  const orderArea = document.getElementById("orderArea");

  let formValues = null; // הבחירות בטופס – נשמרות גם אם השליחה נכשלה
  let pendingOrder = null; // מנה שמחכה לאישור החלפה

  // ---------- טעינה ראשונית ----------

  let db = loadDb();
  let group = getGroup(db, groupId);
  if (!group) {
    document.getElementById("notFound").hidden = false;
    return;
  }
  document.getElementById("groupPage").hidden = false;
  const menu = MENUS[group.category];
  formValues = emptyValues(menu);

  // הצטרפות מקישור "הצטרף"
  if (getParam("join") && group.participants.indexOf(me.personalId) === -1) {
    if (isGroupAcceptingOrders(group)) {
      group.participants.push(me.personalId);
      saveDb(db);
      toast("הצטרפת להזמנה של " + group.ownerName, "success");
    } else {
      toast("לא ניתן להצטרף להזמנה כי היא כבר נסגרה.", "error");
    }
    history.replaceState(null, "", "group.html?id=" + group.id);
  }

  // ---------- ציור העמוד ----------

  function render() {
    db = loadDb();
    group = getGroup(db, groupId);
    if (!group) {
      document.getElementById("groupPage").hidden = true;
      document.getElementById("notFound").hidden = false;
      return;
    }
    const cat = CATEGORIES[group.category];
    const orders = ordersOfGroup(db, group.id);
    const isOwner = group.ownerId === me.personalId;

    document.title = "BIST WOLT – " + group.name;
    document.getElementById("backLink").href = "category.html?cat=" + group.category;
    document.getElementById("backLink").textContent = "→ חזרה ל" + cat.label;
    document.getElementById("groupTitle").textContent = cat.emoji + " " + group.name;
    document.getElementById("groupMeta").textContent =
      "נפתחה ע״י " + group.ownerName + " בשעה " + formatTime(group.createdAt) +
      " · " + group.participants.length + " משתתפים · " + orders.length + " מנות";
    document.getElementById("groupBadge").innerHTML = statusBadge(group.status);

    renderOwnerTools(isOwner);
    renderOrderArea(orders);
    renderParticipants(orders, isOwner);
    renderSummary(orders);
  }

  // ---------- כלים לבעל ההזמנה ----------

  function renderOwnerTools(isOwner) {
    const tools = document.getElementById("ownerTools");
    tools.hidden = !isOwner;
    if (!isOwner) return;

    const buttons = [];
    if (group.status === "open") buttons.push(["closing", "⏳ סמן כנסגרת בקרוב", ""]);
    if (group.status === "open" || group.status === "closing") buttons.push(["close", "🔒 סגור הזמנה", ""]);
    if (group.status !== "finalized") buttons.push(["finalize", "✅ הוצא הזמנה", "btn-primary"]);
    if (group.status === "closed" || group.status === "finalized") buttons.push(["reopen", "🔓 פתח מחדש", ""]);
    buttons.push(["rename", "✏️ שינוי שם", ""]);
    buttons.push(["delete", "🗑 מחק הזמנה", "btn-danger"]);

    document.getElementById("ownerButtons").innerHTML = buttons
      .map(function (b) {
        return '<button class="btn btn-sm ' + b[2] + '" type="button" data-owner="' + b[0] + '">' + b[1] + "</button>";
      })
      .join("");
  }

  document.getElementById("ownerTools").addEventListener("click", function (event) {
    const btn = event.target.closest("[data-owner]");
    if (!btn) return;
    const action = btn.dataset.owner;

    if (action === "rename") {
      openRename();
      return;
    }
    if (action === "delete") {
      if (!confirm("למחוק את ההזמנה הקבוצתית וכל המנות שבה?")) return;
      db = loadDb();
      db.groups = db.groups.filter(function (g) {
        return g.id !== group.id;
      });
      db.orders = db.orders.filter(function (o) {
        return o.groupId !== group.id;
      });
      saveDb(db);
      toast("ההזמנה הקבוצתית נמחקה");
      location.href = "category.html?cat=" + group.category;
      return;
    }

    const newStatus = { closing: "closing", close: "closed", finalize: "finalized", reopen: "open" }[action];
    const messages = {
      closing: "ההזמנה סומנה כנסגרת בקרוב",
      closed: "ההזמנה נסגרה",
      finalized: "ההזמנה הוצאה בהצלחה! 🎉",
      open: "ההזמנה נפתחה מחדש",
    };
    if (newStatus === "finalized" && ordersOfGroup(loadDb(), group.id).length === 0) {
      toast("אי אפשר להוציא הזמנה בלי מנות", "error");
      return;
    }
    db = loadDb();
    getGroup(db, group.id).status = newStatus;
    saveDb(db);
    toast(messages[newStatus], "success");
    render();
    if (newStatus === "finalized") {
      document.getElementById("summaryTitle").scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });

  // ---------- שינוי שם ----------

  const renameDialog = document.getElementById("renameDialog");
  const renameInput = document.getElementById("renameInput");
  const renameField = document.getElementById("renameField");

  function openRename() {
    renameInput.value = group.name;
    setFieldError(renameField, "");
    renameDialog.showModal();
    renameInput.select();
  }

  document.getElementById("renameCancel").addEventListener("click", function () {
    renameDialog.close();
  });

  document.getElementById("renameForm").addEventListener("submit", function (event) {
    event.preventDefault();
    const name = renameInput.value.trim();
    let error = "";
    if (name === "") error = "נא להזין שם להזמנה";
    else if (name.length < 2) error = "השם קצר מדי (לפחות 2 תווים)";
    setFieldError(renameField, error);
    if (error) return;
    db = loadDb();
    getGroup(db, group.id).name = name;
    saveDb(db);
    renameDialog.close();
    toast("השם עודכן", "success");
    render();
  });

  // ---------- אזור ההזמנה: טופס / ההזמנה שלי / הודעה ----------

  function renderOrderArea(orders) {
    const myOrder = orders.find(function (o) {
      return o.userId === me.personalId;
    });
    const joined = group.participants.indexOf(me.personalId) !== -1;

    if (myOrder) {
      orderArea.innerHTML =
        '<div class="card my-order fade-in"><div class="card-body">' +
        '<p class="muted small">ההזמנה שלך ✓</p>' +
        '<h3 style="margin:6px 0 4px;font-size:1.25rem">' + escapeHtml(myOrder.summary) + "</h3>" +
        '<p class="muted small">נשלחה בשעה ' + formatTime(myOrder.createdAt) + "</p>" +
        (isGroupAcceptingOrders(group)
          ? '<div class="form-actions" style="margin-top:16px"><button class="btn btn-danger" type="button" data-my="delete">מחק את המנה שלי</button></div>'
          : "") +
        "</div></div>";
      return;
    }

    if (!isGroupAcceptingOrders(group)) {
      orderArea.innerHTML =
        '<div class="notice">' +
        (isDayClosed() && (group.status === "open" || group.status === "closing")
          ? "ההזמנות נסגרו"
          : group.status === "finalized"
          ? "ההזמנה כבר הוצאה למסעדה, ואי אפשר להוסיף מנות."
          : "ההזמנה נסגרה, ואי אפשר להוסיף מנות.") +
        "</div>";
      return;
    }

    if (!joined) {
      orderArea.innerHTML =
        '<div class="empty-state"><div class="emoji">' + CATEGORIES[group.category].emoji + "</div>" +
        "<h3>רוצה להצטרף?</h3><p>הצטרף להזמנה של " + escapeHtml(group.ownerName) + " ובחר מנה.</p>" +
        '<button class="btn btn-primary" type="button" data-my="join">הצטרף להזמנה</button></div>';
      return;
    }

    renderForm();
  }

  orderArea.addEventListener("click", function (event) {
    const btn = event.target.closest("[data-my]");
    if (!btn) return;
    db = loadDb();
    if (btn.dataset.my === "join") {
      if (!isGroupAcceptingOrders(getGroup(db, group.id))) {
        toast("לא ניתן להצטרף להזמנה כי היא כבר נסגרה.", "error");
        render();
        return;
      }
      getGroup(db, group.id).participants.push(me.personalId);
      saveDb(db);
      toast("הצטרפת! עכשיו בחר מנה", "success");
      render();
    }
    if (btn.dataset.my === "delete") {
      if (!confirm("למחוק את המנה שלך מההזמנה?")) return;
      const mine = ordersOfGroup(db, group.id).find(function (o) {
        return o.userId === me.personalId;
      });
      if (mine) deleteOrder(db, mine.id);
      saveDb(db);
      formValues = emptyValues(menu);
      toast("ההזמנה נמחקה");
      render();
    }
  });

  // ---------- טופס בחירת המנה ----------

  function fieldHtml(f) {
    const v = formValues[f.key];
    const req = f.required ? ' <span class="required-mark">*</span>' : "";
    let inner = "";

    if (f.type === "single" || f.type === "multi") {
      inner =
        '<fieldset><legend>' + f.label + req + "</legend>" +
        '<div class="chips" data-key="' + f.key + '" data-type="' + f.type + '">' +
        f.options
          .map(function (opt) {
            const selected = f.type === "single" ? v === opt : v.indexOf(opt) !== -1;
            return (
              '<button type="button" class="chip' + (selected ? " selected" : "") + '" aria-pressed="' + selected +
              '" data-value="' + escapeHtml(opt) + '">' + escapeHtml(opt) + "</button>"
            );
          })
          .join("") +
        "</div></fieldset>";
    } else if (f.type === "text" || f.type === "notes") {
      inner =
        '<label for="f-' + f.key + '">' + f.label + req + "</label>" +
        '<textarea class="textarea" id="f-' + f.key + '" data-key="' + f.key + '" rows="2" placeholder="' +
        escapeHtml(f.placeholder) + '">' + escapeHtml(v) + "</textarea>";
    } else if (f.type === "stepper") {
      inner =
        '<div class="stepper-row"><span class="muted">' + f.label + "</span>" +
        '<div class="stepper" data-key="' + f.key + '">' +
        '<button type="button" data-step="1" aria-label="הוסף"' + (v >= f.max ? " disabled" : "") + ">+</button>" +
        "<output>" + v + "</output>" +
        '<button type="button" data-step="-1" aria-label="הפחת"' + (v <= f.min ? " disabled" : "") + ">−</button>" +
        "</div></div>";
    }
    return '<div class="field" data-field="' + f.key + '">' + inner + '<p class="field-error"></p></div>';
  }

  function renderForm() {
    const cat = CATEGORIES[group.category];
    orderArea.innerHTML =
      '<form class="card fade-in" id="orderForm" novalidate><div class="card-body">' +
      '<h3 style="font-size:1.3rem;margin-bottom:4px">מה תזמין? ' + cat.emoji + "</h3>" +
      '<p class="muted small" style="margin-bottom:18px">שדות עם <span class="required-mark">*</span> הם חובה</p>' +
      '<div id="formFields"></div>' +
      '<p class="preview-line" id="preview" aria-live="polite"></p>' +
      '<div class="form-actions">' +
      '<button class="btn" type="button" id="resetBtn">איפוס</button>' +
      '<button class="btn btn-primary" type="submit" id="submitBtn">שלח הזמנה ' + cat.emoji + "</button>" +
      "</div></div></form>";
    renderFields();
    bindForm();
  }

  // מצייר מחדש רק את השדות – נקרא אחרי כל בחירה, כי שדות יכולים להופיע או להיעלם
  function renderFields() {
    document.getElementById("formFields").innerHTML = menu.fields
      .filter(function (f) {
        return isFieldVisible(f, formValues);
      })
      .map(fieldHtml)
      .join("");
    updatePreview();
  }

  function updatePreview() {
    const preview = document.getElementById("preview");
    const errors = validateMenu(menu, formValues);
    if (Object.keys(errors).length) {
      preview.innerHTML = "תצוגה מקדימה תופיע כאן אחרי שתבחר את שדות החובה";
    } else {
      preview.innerHTML = "ככה זה יופיע בסיכום: <strong>" + escapeHtml(menu.summary(formValues)) + "</strong>";
    }
  }

  function showErrors(errors) {
    document.querySelectorAll("#formFields .field").forEach(function (fieldEl) {
      setFieldError(fieldEl, errors[fieldEl.dataset.field] || "");
    });
  }

  function bindForm() {
    const form = document.getElementById("orderForm");
    const fields = document.getElementById("formFields");

    // בחירת צ'יפים ושינוי כמות
    fields.addEventListener("click", function (event) {
      const chip = event.target.closest(".chip");
      const stepBtn = event.target.closest("[data-step]");

      if (chip) {
        const chipGroup = chip.parentElement;
        const key = chipGroup.dataset.key;
        const value = chip.dataset.value;
        if (chipGroup.dataset.type === "single") {
          formValues[key] = formValues[key] === value ? null : value;
        } else {
          const list = formValues[key];
          const i = list.indexOf(value);
          if (i === -1) list.push(value);
          else list.splice(i, 1);
        }
        renderFields();
      }

      if (stepBtn) {
        const key = stepBtn.parentElement.dataset.key;
        const f = menu.fields.find(function (x) {
          return x.key === key;
        });
        const next = formValues[key] + Number(stepBtn.dataset.step);
        if (next >= f.min && next <= f.max) formValues[key] = next;
        renderFields();
      }
    });

    // הקלדה בשדות טקסט
    fields.addEventListener("input", function (event) {
      if (event.target.dataset.key) {
        formValues[event.target.dataset.key] = event.target.value;
        const fieldEl = event.target.closest(".field");
        if (fieldEl.classList.contains("has-error")) {
          setFieldError(fieldEl, validateMenu(menu, formValues)[fieldEl.dataset.field] || "");
        }
        updatePreview();
      }
    });

    document.getElementById("resetBtn").addEventListener("click", function () {
      formValues = emptyValues(menu);
      renderFields();
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const errors = validateMenu(menu, formValues);
      showErrors(errors);
      if (Object.keys(errors).length) {
        toast("יש שדות שצריך להשלים", "error");
        return;
      }
      const details = JSON.parse(JSON.stringify(formValues));
      if (details.text) details.text = details.text.trim();
      if (details.notes) details.notes = details.notes.trim();
      submitOrder(details, menu.summary(details), false);
    });
  }

  // ---------- שליחת המנה ("צד השרת") ----------

  function submitOrder(details, summary, replaceExisting) {
    const submitBtn = document.getElementById("submitBtn");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "שולח...";
    }

    fakeServer(function () {
      const fresh = loadDb();
      const g = getGroup(fresh, group.id);
      if (!g) return { error: "missing" };
      if (!isGroupAcceptingOrders(g)) return { error: "closed" };

      const existing = findActiveOrders(fresh, me.personalId, g.category);
      if (existing.length >= MAX_ACTIVE_ORDERS_PER_USER) {
        if (!replaceExisting) return { error: "duplicate", existing: existing };
        existing.forEach(function (o) {
          deleteOrder(fresh, o.id);
        });
      }
      placeOrder(fresh, g, fresh.users[me.personalId], details, summary);
      saveDb(fresh);
      return { ok: true };
    })
      .then(function (result) {
        if (result.ok) {
          formValues = emptyValues(menu);
          toast("ההזמנה נשלחה בהצלחה! 🎉", "success");
          render();
          return;
        }
        resetSubmitButton();
        if (result.error === "duplicate") {
          openReplaceDialog(result.existing, details, summary);
        } else if (result.error === "closed") {
          toast("ההזמנות נסגרו – אי אפשר להוסיף מנות", "error");
          render();
        } else {
          render();
        }
      })
      .catch(function () {
        resetSubmitButton();
        toast("משהו השתבש, נסה שוב.", "error");
      });
  }

  function resetSubmitButton() {
    const submitBtn = document.getElementById("submitBtn");
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "שלח הזמנה " + CATEGORIES[group.category].emoji;
    }
  }

  // ---------- חלון "כבר יש לך הזמנה פעילה" ----------

  const replaceDialog = document.getElementById("replaceDialog");

  function openReplaceDialog(existing, details, summary) {
    pendingOrder = { details: details, summary: summary };
    const db2 = loadDb();
    document.getElementById("replaceExisting").innerHTML = existing
      .map(function (o) {
        const g = getGroup(db2, o.groupId);
        return (
          CATEGORIES[o.category].emoji + " <strong>" + escapeHtml(o.summary) + "</strong>" +
          (g ? '<br><span class="small">בהזמנה "' + escapeHtml(g.name) + '"</span>' : "")
        );
      })
      .join("<br>");
    replaceDialog.showModal();
  }

  document.getElementById("replaceCancel").addEventListener("click", function () {
    pendingOrder = null;
    replaceDialog.close();
  });

  document.getElementById("replaceConfirm").addEventListener("click", function () {
    replaceDialog.close();
    if (pendingOrder) submitOrder(pendingOrder.details, pendingOrder.summary, true);
    pendingOrder = null;
  });

  // ---------- משתתפים ----------

  function renderParticipants(orders, isOwner) {
    document.getElementById("participantsCount").textContent = orders.length + " מתוך " + group.participants.length + " הזמינו";
    const list = document.getElementById("participantsList");

    list.innerHTML = group.participants
      .map(function (pid) {
        const user = db.users[pid];
        const order = orders.find(function (o) {
          return o.userId === pid;
        });
        const name = user ? user.fullName : pid;
        const canRemove = isOwner && pid !== me.personalId && isGroupAcceptingOrders(group);
        return (
          '<li class="' + (pid === me.personalId ? "mine" : "") + '">' +
          '<span class="avatar">' + escapeHtml(initials(name)) + "</span>" +
          '<div class="who"><strong>' + escapeHtml(name) + (pid === group.ownerId ? " 👑" : "") + "</strong>" +
          '<span class="what">' + (order ? escapeHtml(order.summary) : "עדיין בוחר...") + "</span></div>" +
          (canRemove ? '<button class="btn btn-sm btn-ghost" type="button" data-remove="' + pid + '" aria-label="הסר את ' + escapeHtml(name) + '">✕</button>' : "") +
          "</li>"
        );
      })
      .join("");
  }

  document.getElementById("participantsList").addEventListener("click", function (event) {
    const btn = event.target.closest("[data-remove]");
    if (!btn) return;
    const pid = btn.dataset.remove;
    if (!confirm("להסיר את המשתתף ואת המנה שלו מההזמנה?")) return;
    db = loadDb();
    const g = getGroup(db, group.id);
    g.participants = g.participants.filter(function (p) {
      return p !== pid;
    });
    db.orders = db.orders.filter(function (o) {
      return !(o.groupId === g.id && o.userId === pid);
    });
    saveDb(db);
    toast("המשתתף הוסר");
    render();
  });

  // ---------- סיכום ההזמנה ----------

  function buildSummaryText(orders) {
    const cat = CATEGORIES[group.category];
    if (!orders.length) return "עדיין אין מנות בהזמנה.";

    let text = cat.emoji + " " + group.name + " – הזמנה מ-BIST WOLT\n\n";
    orders.forEach(function (o, i) {
      text += i + 1 + ". " + o.userName + ": " + o.summary + "\n";
    });

    // ריכוז מנות זהות – נוח להקראה בטלפון למסעדה
    const counts = {};
    orders.forEach(function (o) {
      counts[o.summary] = (counts[o.summary] || 0) + 1;
    });
    const repeated = Object.keys(counts).filter(function (k) {
      return counts[k] > 1;
    });
    if (repeated.length) {
      text += "\nמנות זהות:\n";
      repeated.forEach(function (k) {
        text += counts[k] + " × " + k + "\n";
      });
    }

    text += "\nסה״כ: " + orders.length + " מנות מ-" + group.participants.length + " משתתפים";
    return text;
  }

  function renderSummary(orders) {
    document.getElementById("summaryTitle").textContent =
      group.status === "finalized" ? "✅ סיכום ההזמנה הסופי" : "סיכום ביניים";
    document.getElementById("summaryText").textContent = buildSummaryText(orders);
    document.getElementById("copyBtn").disabled = orders.length === 0;
  }

  document.getElementById("copyBtn").addEventListener("click", function () {
    const text = document.getElementById("summaryText").textContent;
    if (!navigator.clipboard) {
      toast("לא הצלחנו להעתיק, נסה לסמן ולהעתיק ידנית", "error");
      return;
    }
    navigator.clipboard.writeText(text).then(
      function () {
        toast("הועתק ללוח! 📋", "success");
      },
      function () {
        toast("לא הצלחנו להעתיק, נסה לסמן ולהעתיק ידנית", "error");
      }
    );
  });

  // עדכון אוטומטי כשמשתתף אחר (בלשונית אחרת) משנה את ההזמנה
  window.addEventListener("storage", function (event) {
    if (event.key === DB_KEY) render();
  });

  render();
});
