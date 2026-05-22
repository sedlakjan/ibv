const STORAGE_KEYS = {
  settings: "financial-goals-settings-v1",
  progress: "financial-goals-progress-v1",
  responses: "financial-goals-responses-v1",
  ui: "financial-goals-ui-v2",
};

const DEFAULT_SETTINGS = {
  startDate: "2026-05-18",
  weekdays: [2, 3, 4, 5],
  version: "2026-05-18-default-v1",
};

const PASSWORD_HASH = "2e488a386963212f07524c05652870774dff1a1358b987a83430d5e5b76abecf";
const FALLBACK_PASSWORD = "IBV-reset-2026!";

const refs = {
  loginPanel: document.querySelector("#loginPanel"),
  settingsPanel: document.querySelector("#settingsPanel"),
  loginForm: document.querySelector("#loginForm"),
  passwordInput: document.querySelector("#passwordInput"),
  loginError: document.querySelector("#loginError"),
  settingsForm: document.querySelector("#settingsForm"),
  startDateInput: document.querySelector("#startDateInput"),
  schedulePreview: document.querySelector("#schedulePreview"),
  settingsError: document.querySelector("#settingsError"),
  settingsSuccess: document.querySelector("#settingsSuccess"),
  backToAppLink: document.querySelector("#backToAppLink"),
};

refs.loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  refs.loginError.hidden = true;

  const hash = await digestText(refs.passwordInput.value);

  if (hash !== PASSWORD_HASH) {
    refs.loginError.hidden = false;
    return;
  }

  refs.loginPanel.hidden = true;
  refs.settingsPanel.hidden = false;
  loadCurrentSettings();
});

refs.settingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  refs.settingsError.hidden = true;
  refs.settingsSuccess.hidden = true;

  const startDate = refs.startDateInput.value;

  if (!isMonday(startDate)) {
    refs.settingsError.hidden = false;
    return;
  }

  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify({
    startDate,
    weekdays: [...DEFAULT_SETTINGS.weekdays],
    version: DEFAULT_SETTINGS.version,
  }));

  localStorage.removeItem(STORAGE_KEYS.progress);
  localStorage.removeItem(STORAGE_KEYS.responses);
  localStorage.removeItem(STORAGE_KEYS.ui);
  updateBackToAppLink(startDate);
  refs.settingsSuccess.hidden = false;
  renderPreview(startDate);
});

refs.startDateInput.addEventListener("input", () => {
  refs.settingsError.hidden = true;
  refs.settingsSuccess.hidden = true;
  updateBackToAppLink(refs.startDateInput.value);
  renderPreview(refs.startDateInput.value);
});

function loadCurrentSettings() {
  const stored = safelyReadJson(STORAGE_KEYS.settings);
  const settings = isValidSettings(stored) ? stored : DEFAULT_SETTINGS;
  refs.startDateInput.value = settings.startDate;
  updateBackToAppLink(settings.startDate);
  renderPreview(settings.startDate);
}

function updateBackToAppLink(startDate) {
  const encodedStartDate = encodeURIComponent(startDate || DEFAULT_SETTINGS.startDate);
  refs.backToAppLink.href = `../index.html?startDate=${encodedStartDate}`;
}

function renderPreview(startDate) {
  if (!startDate) {
    refs.schedulePreview.textContent = "Vyber pondelok začiatku cyklu.";
    return;
  }

  const monday = parseDateKey(startDate);
  const firstChallenge = addDays(monday, 1);
  const friday = addDays(monday, 4);
  const end = addDays(monday, 53);
  const mondayNote = isMonday(startDate) ? "" : " Tento dátum nie je pondelok.";

  refs.schedulePreview.textContent = [
    `Intro: ${formatDate(monday)}`,
    `Prvá výzva: ${formatDate(firstChallenge)}`,
    `Prvý piatkový overview: ${formatDate(friday)}`,
    `Koniec 8. týždňa: ${formatDate(end)}.`,
    mondayNote,
  ].filter(Boolean).join(" ");
}

function isValidSettings(value) {
  return (
    value &&
    typeof value.startDate === "string" &&
    value.version === DEFAULT_SETTINGS.version &&
    Array.isArray(value.weekdays) &&
    value.weekdays.length > 0
  );
}

function isMonday(dateKey) {
  if (!dateKey) {
    return false;
  }

  return parseDateKey(dateKey).getDay() === 1;
}

function parseDateKey(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

function addDays(date, amount) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + amount);
  return copy;
}

function formatDate(date) {
  return date.toLocaleDateString("sk-SK", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function safelyReadJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

async function digestText(value) {
  if (!crypto?.subtle) {
    return value === FALLBACK_PASSWORD ? PASSWORD_HASH : "";
  }

  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
