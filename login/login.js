const DEFAULT_SETTINGS = {
  startDate: "2026-05-11",
  weekdays: [2, 3, 4, 5],
  version: "2026-05-11-default-v1",
};

const state = {
  password: "",
  contentThemes: cloneContent(window.SERVER_PROGRAM_CONFIG?.content || window.FINANCIAL_THEMES || []),
  defaultThemes: cloneContent(window.FINANCIAL_THEMES || []),
};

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
  contentEditor: document.querySelector("#contentEditor"),
  contentError: document.querySelector("#contentError"),
  contentSuccess: document.querySelector("#contentSuccess"),
  saveContentButton: document.querySelector("#saveContentButton"),
  resetContentButton: document.querySelector("#resetContentButton"),
  resetConfirm: document.querySelector("#resetConfirm"),
  cancelResetContentButton: document.querySelector("#cancelResetContentButton"),
  confirmResetContentButton: document.querySelector("#confirmResetContentButton"),
  expandContentButton: document.querySelector("#expandContentButton"),
  collapseContentButton: document.querySelector("#collapseContentButton"),
  backToAppLink: document.querySelector("#backToAppLink"),
};

refs.loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  refs.loginError.hidden = true;

  state.password = refs.passwordInput.value;

  if (!state.password) {
    refs.loginError.hidden = false;
    return;
  }

  refs.loginPanel.hidden = true;
  refs.settingsPanel.hidden = false;
  loadCurrentSettings();
  renderContentEditor();
});

refs.settingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  refs.settingsError.hidden = true;
  refs.settingsSuccess.hidden = true;

  const startDate = refs.startDateInput.value;

  if (!isMonday(startDate)) {
    showError("Vyber pondelok.");
    return;
  }

  try {
    const response = await fetch("../api/program-config.php", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        password: state.password,
        startDate,
      }),
    });
    const result = await response.json();

    if (!response.ok || !result.ok) {
      showError(result.error || "Dátum sa nepodarilo uložiť.");
      return;
    }

    window.SERVER_PROGRAM_CONFIG = result.config;
    state.contentThemes = cloneContent(result.config.content || state.contentThemes);
    refs.settingsSuccess.hidden = false;
    updateBackToAppLink(result.config.startDate);
    renderPreview(result.config.startDate);
  } catch (error) {
    showError("Server neodpovedá. Skontroluj, či stránka beží cez PHP server.");
  }
});

refs.contentEditor.addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-edit-field]");

  if (!editButton) {
    return;
  }

  const row = editButton.closest(".text-row");
  const input = row?.querySelector("[data-content-path]");

  if (!row || !input) {
    return;
  }

  row.classList.add("is-editing");
  input.disabled = false;
  input.focus();

  if (typeof input.setSelectionRange === "function") {
    input.setSelectionRange(input.value.length, input.value.length);
  }
});

refs.contentEditor.addEventListener("input", (event) => {
  const field = event.target.closest("[data-content-path]");

  if (!field) {
    return;
  }

  setContentValue(field.dataset.contentPath, field.value);
  refs.contentError.hidden = true;
  refs.contentSuccess.hidden = true;
});

refs.saveContentButton.addEventListener("click", saveContent);

refs.resetContentButton.addEventListener("click", () => {
  refs.resetConfirm.hidden = false;
  refs.resetContentButton.setAttribute("aria-expanded", "true");
  refs.resetConfirm.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

refs.cancelResetContentButton.addEventListener("click", () => {
  refs.resetConfirm.hidden = true;
  refs.resetContentButton.setAttribute("aria-expanded", "false");
});

refs.confirmResetContentButton.addEventListener("click", () => {
  state.contentThemes = cloneContent(state.defaultThemes);
  refs.contentError.hidden = true;
  refs.contentSuccess.hidden = true;
  refs.resetConfirm.hidden = true;
  refs.resetContentButton.setAttribute("aria-expanded", "false");
  renderContentEditor();
});

refs.expandContentButton.addEventListener("click", () => {
  refs.contentEditor.querySelectorAll("details").forEach((details) => {
    details.open = true;
  });
});

refs.collapseContentButton.addEventListener("click", () => {
  refs.contentEditor.querySelectorAll("details").forEach((details) => {
    details.open = false;
  });
});

refs.startDateInput.addEventListener("input", () => {
  refs.settingsError.hidden = true;
  refs.settingsSuccess.hidden = true;
  updateBackToAppLink(refs.startDateInput.value);
  renderPreview(refs.startDateInput.value);
});

function loadCurrentSettings() {
  const settings = getServerSettings() || DEFAULT_SETTINGS;
  state.contentThemes = cloneContent(window.SERVER_PROGRAM_CONFIG?.content || state.defaultThemes);
  refs.startDateInput.value = settings.startDate;
  updateBackToAppLink(settings.startDate);
  renderPreview(settings.startDate);
}

function getServerSettings() {
  const config = window.SERVER_PROGRAM_CONFIG;

  if (!config || typeof config !== "object" || !isMonday(config.startDate)) {
    return null;
  }

  return {
    startDate: config.startDate,
    weekdays: [...DEFAULT_SETTINGS.weekdays],
    version: config.settingsVersion || DEFAULT_SETTINGS.version,
  };
}

function updateBackToAppLink(startDate) {
  refs.backToAppLink.href = "../index.html";

  if (isMonday(startDate)) {
    refs.backToAppLink.href = `../index.html?startDate=${encodeURIComponent(startDate)}`;
  }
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

function renderContentEditor() {
  const themes = Array.isArray(state.contentThemes) ? state.contentThemes : [];

  if (themes.length === 0) {
    refs.contentEditor.innerHTML = '<p class="admin-note">Texty sa nepodarilo načítať.</p>';
    return;
  }

  refs.contentEditor.innerHTML = themes
    .map((theme, weekIndex) => renderWeekEditor(theme, weekIndex))
    .join("");
}

function renderWeekEditor(theme, weekIndex) {
  const weekNumber = weekIndex + 1;
  const reflections = Array.isArray(theme.reflections) ? theme.reflections : [];
  const rows = [
    renderTextRow({
      label: "Názov týždňa",
      path: `${weekIndex}.name`,
      value: theme.name,
      multiline: false,
    }),
    renderTextRow({
      label: "Krátky popis",
      path: `${weekIndex}.tagline`,
      value: theme.tagline,
      multiline: true,
    }),
    ...reflections.map((reflection, reflectionIndex) => renderReflectionEditor(reflection, weekIndex, reflectionIndex)),
  ].join("");

  return `
    <details class="content-week" ${weekIndex === 0 ? "open" : ""}>
      <summary>
        <span>Týždeň ${weekNumber}</span>
        <strong>${escapeHtml(theme.name || "Bez názvu")}</strong>
      </summary>
      <div class="content-week-body">
        ${rows}
      </div>
    </details>
  `;
}

function renderReflectionEditor(reflection, weekIndex, reflectionIndex) {
  const basePath = `${weekIndex}.reflections.${reflectionIndex}`;
  const interaction = reflection.interaction && typeof reflection.interaction === "object" ? reflection.interaction : null;
  const optionRows = interaction?.options
    ? interaction.options.map((option, optionIndex) => renderTextRow({
      label: `Odpoveď ${optionIndex + 1}`,
      path: `${basePath}.interaction.options.${optionIndex}`,
      value: option,
      multiline: false,
    })).join("")
    : "";
  const followUpRows = interaction?.followUp
    ? [
      renderTextRow({
        label: "Doplňujúca otázka",
        path: `${basePath}.interaction.followUp.prompt`,
        value: interaction.followUp.prompt,
        multiline: true,
      }),
      ...(interaction.followUp.options || []).map((option, optionIndex) => renderTextRow({
        label: `Doplňujúca odpoveď ${optionIndex + 1}`,
        path: `${basePath}.interaction.followUp.options.${optionIndex}`,
        value: option,
        multiline: false,
      })),
    ].join("")
    : "";

  return `
    <section class="content-day">
      <div class="content-day-head">
        <span>${escapeHtml(getDayName(reflection.day))}</span>
        <strong>${escapeHtml(reflection.label || "Text")}</strong>
      </div>
      ${renderTextRow({
        label: "Typ dňa",
        path: `${basePath}.label`,
        value: reflection.label,
        multiline: false,
      })}
      ${renderTextRow({
        label: "Hlavná otázka / nadpis",
        path: `${basePath}.question`,
        value: reflection.question,
        multiline: true,
      })}
      ${renderTextRow({
        label: "Text pod otázkou",
        path: `${basePath}.support`,
        value: reflection.support,
        multiline: true,
      })}
      ${interaction?.prompt ? renderTextRow({
        label: "Prompt odpovedí",
        path: `${basePath}.interaction.prompt`,
        value: interaction.prompt,
        multiline: true,
      }) : ""}
      ${optionRows}
      ${followUpRows}
      ${reflection.reveal ? renderTextRow({
        label: "Sumár / odhalenie",
        path: `${basePath}.reveal`,
        value: reflection.reveal,
        multiline: true,
      }) : ""}
    </section>
  `;
}

function renderTextRow({ label, path, value, multiline }) {
  const field = multiline
    ? `<textarea data-content-path="${escapeHtml(path)}" rows="${getTextareaRows(value)}" disabled>${escapeHtml(value || "")}</textarea>`
    : `<input data-content-path="${escapeHtml(path)}" type="text" value="${escapeHtml(value || "")}" disabled>`;

  return `
    <label class="text-row">
      <span>${escapeHtml(label)}</span>
      <div class="text-row-control">
        ${field}
        <button class="icon-button" type="button" data-edit-field aria-label="Upraviť ${escapeHtml(label)}">
          <span class="material-symbols-outlined" aria-hidden="true">edit</span>
        </button>
      </div>
    </label>
  `;
}

async function saveContent() {
  refs.contentError.hidden = true;
  refs.contentSuccess.hidden = true;

  if (!isValidContent(state.contentThemes)) {
    showContentError("Niektoré povinné texty sú prázdne.");
    return;
  }

  try {
    const response = await fetch("../api/program-config.php", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        password: state.password,
        startDate: refs.startDateInput.value,
        content: state.contentThemes,
      }),
    });
    const result = await response.json();

    if (!response.ok || !result.ok) {
      showContentError(result.error || "Texty sa nepodarilo uložiť.");
      return;
    }

    window.SERVER_PROGRAM_CONFIG = result.config;
    state.contentThemes = cloneContent(result.config.content || state.contentThemes);
    refs.contentSuccess.hidden = false;
    refs.contentEditor.querySelectorAll("[data-content-path]").forEach((field) => {
      field.disabled = true;
      field.closest(".text-row")?.classList.remove("is-editing");
    });
  } catch (error) {
    showContentError("Server neodpovedá. Skontroluj, či stránka beží cez PHP server.");
  }
}

function setContentValue(path, value) {
  const parts = path.split(".");
  let target = state.contentThemes;

  for (let index = 0; index < parts.length - 1; index += 1) {
    const part = normalizePathPart(parts[index]);
    target = target?.[part];
  }

  if (!target) {
    return;
  }

  target[normalizePathPart(parts[parts.length - 1])] = value;
}

function normalizePathPart(part) {
  return /^\d+$/.test(part) ? Number(part) : part;
}

function isValidContent(value) {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((week) =>
      week &&
      typeof week.name === "string" &&
      week.name.trim() !== "" &&
      Array.isArray(week.reflections) &&
      week.reflections.length > 0 &&
      week.reflections.every((reflection) =>
        reflection &&
        typeof reflection.question === "string" &&
        reflection.question.trim() !== "" &&
        typeof reflection.support === "string"
      )
    )
  );
}

function showContentError(message) {
  refs.contentError.textContent = message;
  refs.contentError.hidden = false;
}

function cloneContent(value) {
  try {
    return JSON.parse(JSON.stringify(value || []));
  } catch (error) {
    return [];
  }
}

function getDayName(day) {
  return {
    1: "Pondelok",
    2: "Utorok",
    3: "Streda",
    4: "Štvrtok",
    5: "Piatok",
    6: "Sobota",
    7: "Nedeľa",
  }[day] || "Deň";
}

function getTextareaRows(value) {
  const lines = String(value || "").split("\n").length;
  return Math.min(8, Math.max(2, lines + 1));
}

function showError(message) {
  refs.settingsError.textContent = message;
  refs.settingsError.hidden = false;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function isMonday(dateKey) {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return false;
  }

  const date = parseDateKey(dateKey);
  return !Number.isNaN(date.getTime()) && date.getDay() === 1;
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
