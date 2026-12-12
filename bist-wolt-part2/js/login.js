/* עמוד כניסה: מספר אישי, ושם מלא בכניסה הראשונה */

// משתמש שכבר מחובר עובר ישר לדף הבית
if (getCurrentUser()) {
  location.href = "home.html";
}

const idForm = document.getElementById("idForm");
const nameForm = document.getElementById("nameForm");
const idInput = document.getElementById("personalId");
const nameInput = document.getElementById("fullName");
const idField = document.getElementById("idField");
const nameField = document.getElementById("nameField");
const idSubmit = document.getElementById("idSubmit");
const nameSubmit = document.getElementById("nameSubmit");

let pendingId = null;

function validatePersonalId(value) {
  if (value === "") return "נא להזין מספר אישי";
  if (!/^\d+$/.test(value)) return "מספר אישי מכיל ספרות בלבד";
  if (value.length < 4 || value.length > 12) return "נא להזין מספר אישי תקין (4–12 ספרות)";
  return "";
}

function validateFullName(value) {
  if (value === "") return "נא להזין שם מלא";
  if (value.length < 2) return "השם קצר מדי";
  if (!/^[א-תa-zA-Z\s'"-]+$/.test(value)) return "השם יכול להכיל אותיות בלבד";
  if (value.split(/\s+/).length < 2) return "נא להזין שם פרטי ושם משפחה";
  return "";
}

function showStep(step) {
  idForm.hidden = step !== 1;
  nameForm.hidden = step !== 2;
  document.getElementById("stepDot2").classList.toggle("on", step === 2);
  (step === 1 ? idInput : nameInput).focus();
}

function finishLogin(user, isNew) {
  localStorage.setItem(SESSION_KEY, user.personalId);
  toast(isNew ? "המשתמש נוצר, בתיאבון! 🎉" : "ברוך שובך, " + user.fullName.split(" ")[0] + "!", "success");
  setTimeout(function () {
    location.href = "home.html";
  }, 700);
}

// מחיקת השגיאה כשהמשתמש מתקן את הקלט
idInput.addEventListener("input", function () {
  idInput.value = idInput.value.replace(/\s/g, "");
  if (idField.classList.contains("has-error")) setFieldError(idField, validatePersonalId(idInput.value));
});

nameInput.addEventListener("input", function () {
  if (nameField.classList.contains("has-error")) setFieldError(nameField, validateFullName(nameInput.value.trim()));
});

idForm.addEventListener("submit", function (event) {
  event.preventDefault();
  const value = idInput.value.trim();
  const error = validatePersonalId(value);
  setFieldError(idField, error);
  if (error) {
    idInput.focus();
    return;
  }

  idSubmit.disabled = true;
  idSubmit.textContent = "בודק...";
  fakeServer(function () {
    return loadDb().users[value] || null;
  })
    .then(function (user) {
      if (user) {
        finishLogin(user, false);
      } else {
        pendingId = value;
        showStep(2);
      }
    })
    .catch(function () {
      toast("שגיאה בהתחברות, נסה שוב", "error");
    })
    .finally(function () {
      idSubmit.disabled = false;
      idSubmit.textContent = "כניסה";
    });
});

nameForm.addEventListener("submit", function (event) {
  event.preventDefault();
  const value = nameInput.value.trim().replace(/\s+/g, " ");
  const error = validateFullName(value);
  setFieldError(nameField, error);
  if (error) {
    nameInput.focus();
    return;
  }

  nameSubmit.disabled = true;
  nameSubmit.textContent = "יוצר...";
  fakeServer(function () {
    const db = loadDb();
    const user = {
      personalId: pendingId,
      fullName: value,
      joined: new Date().toISOString(),
      orderCount: 0,
      categoryCounts: {},
      lastOrders: {},
    };
    db.users[pendingId] = user;
    saveDb(db);
    return user;
  })
    .then(function (user) {
      finishLogin(user, true);
    })
    .catch(function () {
      toast("שגיאה ביצירת המשתמש, נסה שוב", "error");
      nameSubmit.disabled = false;
      nameSubmit.textContent = "שמור והמשך";
    });
});

document.getElementById("backBtn").addEventListener("click", function () {
  setFieldError(nameField, "");
  showStep(1);
});
