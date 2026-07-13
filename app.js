const STORAGE_KEYS = {
  settings: "financial-goals-settings-v1",
  progress: "financial-goals-progress-v1",
  responses: "financial-goals-responses-v1",
  ui: "financial-goals-ui-v2",
  content: "financial-goals-content-v1",
  cookieNotice: "financial-goals-cookie-notice-v1",
};

const PROGRAM_CONFIG = {
  timeZone: "Europe/Bratislava",
  startDate: "2026-05-11",
  weekdays: [2, 3, 4, 5],
  settingsVersion: "2026-05-11-default-v1",
};

applyConfiguredContent();

const state = {
  settings: loadSettings(),
  progress: loadProgress(),
  responses: loadResponses(),
  ui: loadUiState(),
  activeSheet: null,
  toastTimer: null,
};

const refs = {
  body: document.body,
  todayLabel: document.querySelector("#todayLabel"),
  todayDateLabel: document.querySelector("#todayDateLabel"),
  todayQuestion: document.querySelector("#todayQuestion"),
  todaySupport: document.querySelector("#todaySupport"),
  responseArea: document.querySelector("#responseArea"),
  introNote: document.querySelector("#introNote"),
  currentThemeBadge: document.querySelector("#currentThemeBadge"),
  completeTodayButton: document.querySelector("#completeTodayButton"),
  progressBlock: document.querySelector("#progressBlock"),
  progressText: document.querySelector("#progressText"),
  progressFill: document.querySelector("#progressFill"),
  nextStepHint: document.querySelector("#nextStepHint"),
  returnHintWrap: document.querySelector("#returnHintWrap"),
  archiveSummary: document.querySelector("#archiveSummary"),
  archiveList: document.querySelector("#archiveList"),
  scheduleList: document.querySelector("#scheduleList"),
  sheetBackdrop: document.querySelector("#sheetBackdrop"),
  archiveSheet: document.querySelector("#archiveSheet"),
  scheduleSheet: document.querySelector("#scheduleSheet"),
  toast: document.querySelector("#toast"),
  cookieNotice: document.querySelector("#cookieNotice"),
  cookieNoticeClose: document.querySelector("#cookieNoticeClose"),
  homeNav: document.querySelector("[data-nav-home]"),
  navItems: Array.from(document.querySelectorAll(".nav-item")),
  openSheetButtons: Array.from(document.querySelectorAll("[data-open-sheet]")),
  closeSheetButtons: Array.from(document.querySelectorAll("[data-close-sheet]")),
  shareButtons: Array.from(document.querySelectorAll('[data-action="share-page"]')),
  reminderButtons: Array.from(document.querySelectorAll('[data-action="download-reminders"]')),
};

renderApp();
bindEvents();
renderCookieNotice();

function bindEvents() {
  refs.completeTodayButton.addEventListener("click", () => {
    const schedule = buildSchedule(state.settings);
    const todayKey = getTodayKey();
    const introState = getIntroState(schedule.entries, todayKey);

    if (introState.isIntroDay) {
      if (introState.isAcknowledged) {
        return;
      }

      markIntroAcknowledged(introState.introDateKey);
      renderApp();
      return;
    }

    const todayEntry = schedule.entries.find((entry) => entry.dateKey === todayKey);

    if (!todayEntry || todayEntry.isFuture || todayEntry.isPause || isCompleted(todayEntry.dateKey)) {
      return;
    }

    markComplete(todayEntry.dateKey, { countsForProgress: entryCountsForProgress(todayEntry) });
    renderApp();
  });

  refs.openSheetButtons.forEach((button) => {
    button.addEventListener("click", () => openSheet(button.dataset.openSheet));
  });

  refs.closeSheetButtons.forEach((button) => {
    button.addEventListener("click", closeSheet);
  });

  refs.sheetBackdrop.addEventListener("click", closeSheet);

  refs.homeNav.addEventListener("click", () => {
    closeSheet();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  refs.shareButtons.forEach((button) => {
    button.addEventListener("click", handleSharePage);
  });

  refs.reminderButtons.forEach((button) => {
    button.addEventListener("click", handleDownloadReminders);
  });

  refs.cookieNoticeClose.addEventListener("click", dismissCookieNotice);

  refs.responseArea.addEventListener("change", handleResponseChange);
  refs.archiveList.addEventListener("change", handleResponseChange);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.activeSheet) {
      closeSheet();
    }
  });
}

function renderCookieNotice() {
  const dismissed = safelyReadJson(STORAGE_KEYS.cookieNotice)?.dismissed === true;
  refs.cookieNotice.hidden = dismissed;
}

function dismissCookieNotice() {
  persistState(STORAGE_KEYS.cookieNotice, {
    dismissed: true,
    dismissedAt: new Date().toISOString(),
  });
  refs.cookieNotice.hidden = true;
}

function renderApp() {
  const schedule = buildSchedule(state.settings);
  const todayKey = getTodayKey();
  const todayEntry = schedule.entries.find((entry) => entry.dateKey === todayKey) || null;
  const currentWeek = getCurrentWeek(schedule.weeks, todayKey);
  const weekProgress = getWeekProgress(currentWeek);
  const nextEntry = schedule.entries.find((entry) => entry.dateKey > todayKey) || null;
  const actionableEntries = schedule.entries.filter(entryCountsForProgress);
  const totalDone = actionableEntries.filter((entry) => isCompleted(entry.dateKey)).length;
  const introState = getIntroState(schedule.entries, todayKey);

  renderTodayCard(todayEntry, currentWeek, nextEntry, weekProgress, introState);
  renderArchive(schedule.weeks, todayKey);
  renderSchedule(schedule.weeks, currentWeek?.index ?? 1);

  refs.archiveSummary.textContent = `${totalDone}/${actionableEntries.length}`;
  syncNavState();
}

function renderTodayCard(todayEntry, currentWeek, nextEntry, weekProgress, introState) {
  const todayKey = getTodayKey();
  refs.responseArea.innerHTML = "";

  if (introState.isIntroDay) {
    refs.todayLabel.textContent = "OSOBNÁ VÝZVA";
    refs.todayLabel.hidden = false;
    refs.todayDateLabel.textContent = "";
    refs.todayDateLabel.hidden = true;
    refs.currentThemeBadge.hidden = true;
    refs.progressBlock.hidden = true;
    refs.returnHintWrap.hidden = false;
    refs.completeTodayButton.classList.remove("is-complete");

    if (introState.isAcknowledged) {
      refs.todayQuestion.textContent = "Toto je tvoj „2 min reset“.";
      refs.todaySupport.textContent = "Každý týždeň tu nájdeš krátky krok, ktorý ti pomôže pomenovať jedno finančné rozhodnutie.";
      refs.todaySupport.hidden = false;
      refs.introNote.textContent = "Stačia 2 minúty.\nLen pre seba.";
      refs.introNote.hidden = false;
      refs.completeTodayButton.hidden = false;
      refs.completeTodayButton.textContent = "Hotovo";
      refs.completeTodayButton.disabled = true;
      refs.completeTodayButton.classList.add("is-complete");
      refs.nextStepHint.textContent = "Zajtra začíname.";
      return;
    }

    refs.todayQuestion.textContent = "Toto je tvoj „2 min reset“.";
    refs.todaySupport.textContent = "Každý týždeň tu nájdeš krátky krok, ktorý ti pomôže pomenovať jedno finančné rozhodnutie.";
    refs.todaySupport.hidden = false;
    refs.introNote.textContent = "Stačia 2 minúty.\nLen pre seba.";
    refs.introNote.hidden = false;
    refs.completeTodayButton.hidden = false;
    refs.completeTodayButton.textContent = "Idem do toho";
    refs.completeTodayButton.disabled = false;
    refs.completeTodayButton.classList.remove("is-complete");
    refs.nextStepHint.textContent = "";
    return;
  }

  refs.currentThemeBadge.hidden = false;
  refs.progressBlock.hidden = false;
  refs.returnHintWrap.hidden = true;
  refs.completeTodayButton.hidden = false;
  refs.introNote.hidden = true;
  refs.todayLabel.hidden = true;
    refs.todayDateLabel.hidden = false;
    refs.todaySupport.hidden = false;
    refs.responseArea.innerHTML = "";
    refs.currentThemeBadge.textContent = currentWeek ? currentWeek.name : "Program";
  let todayDone = false;

  if (todayEntry) {
    const done = isCompleted(todayEntry.dateKey);
    todayDone = done;

    refs.todayLabel.textContent = todayEntry.label.toUpperCase();
    refs.todayDateLabel.textContent = formatDateLong(todayEntry.dateKey);
    refs.todayQuestion.textContent = todayEntry.question;
    refs.todaySupport.textContent = formatEntrySupport(todayEntry);
    refs.responseArea.innerHTML = renderInteraction(todayEntry.interaction, `today-${todayEntry.dateKey}`, todayEntry.dateKey);
    refs.completeTodayButton.textContent = todayEntry.isPause ? "Bez výzvy" : done ? "Hotovo" : "Hotovo";
    refs.completeTodayButton.disabled = todayEntry.isPause || done;
    refs.completeTodayButton.classList.toggle("is-complete", done);
  } else {
    refs.todayLabel.textContent = "Dnes bez nového kroku";
    refs.todayDateLabel.textContent = formatDateLong(todayKey);
    refs.todayQuestion.textContent = "Na dnes nemáš naplánovaný nový krok.";
    refs.todaySupport.textContent = "Archív je stále dostupný. Nesplnený minulý deň vieš doplniť aj spätne.";
    refs.responseArea.innerHTML = "";
    refs.completeTodayButton.textContent = "Žiadny krok dnes";
    refs.completeTodayButton.disabled = true;
    refs.completeTodayButton.classList.remove("is-complete");
  }

  const ratio = weekProgress.total === 0 ? 0 : weekProgress.done / weekProgress.total;
  refs.progressText.textContent = `${weekProgress.done} z ${weekProgress.total} krokov tento týždeň`;
  refs.progressFill.style.width = `${ratio === 0 ? 0 : Math.max(8, ratio * 100)}%`;
    refs.nextStepHint.textContent = todayEntry && !todayDone && !todayEntry.isPause
    ? ""
    : nextEntry
      ? nextEntry.dateKey === shiftDateKey(todayKey, 1)
        ? "Zajtra príde ďalší krok"
        : "Budúci týždeň príde ďalší krok"
      : "Ďalšie týždne sú pripravené";

}

function renderArchive(weeks, todayKey) {
  const pastWeeks = weeks
    .map((week) => ({
      ...week,
      entries: week.entries
        .map((entry, entryIndex) => ({
          ...entry,
          dayNumber: entryIndex + 1,
        }))
        .filter((entry) => entry.dateKey <= todayKey)
        .slice()
        .reverse(),
    }))
    .filter((week) => week.entries.length > 0)
    .reverse();

  if (pastWeeks.length === 0) {
    refs.archiveList.innerHTML = `
      <section class="archive-week">
        <div class="archive-week-head">
          <div>
            <strong>Archív je zatiaľ prázdny</strong>
            <p class="archive-range">Prvé dni sa sem začnú presúvať hneď po ich dátume.</p>
          </div>
        </div>
      </section>
    `;
    return;
  }

  refs.archiveList.innerHTML = pastWeeks
    .map((week, weekIndex) => {
      const entriesHtml = week.entries
        .map((entry, entryIndex) => {
          const done = isCompleted(entry.dateKey);
          const actionButton = entry.isPause
            ? ""
            : `
            <button
              class="archive-button ${done ? "is-complete" : ""}"
              type="button"
              data-complete-date="${entry.dateKey}"
              data-counts-for-progress="${entryCountsForProgress(entry) ? "true" : "false"}"
              ${done ? "disabled" : ""}
            >
              ${done ? "Hotovo" : "Označiť ako hotové"}
            </button>
          `;
          const footer = done
            ? `Splnené ${formatDateTime(state.progress[entry.dateKey]?.completedAt)}`
            : "";

          return `
            <details class="archive-entry" ${weekIndex === 0 && entryIndex === 0 ? "open" : ""}>
              <summary>
                <div class="entry-summary">
                  <div class="entry-summary-left">
                    <span class="entry-meta">${escapeHtml(entry.dayLabel)} · ${escapeHtml(entry.label)}</span>
                    <p class="archive-title">${escapeHtml(`Deň ${entry.dayNumber}.`)}</p>
                  </div>
                  <span class="status-badge ${done ? "done" : "pending"}">${done ? "Splnené" : "Doplniť tento deň"}</span>
                </div>
              </summary>
              <div class="entry-content">
                <p class="archive-question">${escapeHtml(entry.question)}</p>
                <p class="archive-support">${escapeHtml(formatEntrySupport(entry))}</p>
                ${renderInteraction(entry.interaction, `archive-${entry.dateKey}`, entry.dateKey)}
                ${actionButton}
                ${footer ? `<p class="archive-footer">${escapeHtml(footer)}</p>` : ""}
              </div>
            </details>
          `;
        })
        .join("");

      return `
        <section class="archive-week">
          <div class="archive-week-head">
            <div>
              <strong>${escapeHtml(`Týždeň ${week.index} · ${week.name}`)}</strong>
              <p class="archive-range">${escapeHtml(week.rangeLabel)}</p>
            </div>
            <span class="archive-count">${week.entries.length} dni</span>
          </div>
          ${entriesHtml}
        </section>
      `;
    })
    .join("");

  refs.archiveList.querySelectorAll("[data-complete-date]").forEach((button) => {
    button.addEventListener("click", () => {
      markComplete(button.dataset.completeDate, { countsForProgress: button.dataset.countsForProgress !== "false" });
      renderApp();
    });
  });
}

function renderSchedule(weeks, currentWeekIndex) {
  const visibleWeeks = weeks.filter((week) => week.index === currentWeekIndex);

  refs.scheduleList.innerHTML = visibleWeeks
    .map((week) => {
      const overview = getWeeklyOverview(week.index);

      return `
      <article class="schedule-week ${week.index === currentWeekIndex ? "is-current" : ""}">
        <span class="schedule-chip">Týždeň ${week.index}</span>
        <h4 class="schedule-title">${escapeHtml(overview.title || week.name)}</h4>
        <p class="schedule-range">${escapeHtml(week.rangeLabel)}</p>
        <p class="schedule-overview">${escapeHtml(overview.text || week.tagline)}</p>
      </article>
    `;
    })
    .join("");
}

function renderInteraction(interaction, namePrefix, dateKey) {
  if (!interaction) {
    return "";
  }

  const response = getResponse(dateKey);
  const prompt = interaction.prompt
    ? `<p class="response-prompt">${escapeHtml(interaction.prompt)}</p>`
    : "";

  if (interaction.type === "scale") {
    const followUp = interaction.followUp
      ? `
        <div class="response-followup">
          <p class="response-prompt">${escapeHtml(interaction.followUp.prompt)}</p>
          <div class="choice-grid">
            ${interaction.followUp.options.map((option, index) => renderChoiceOption({
              option,
              name: `${namePrefix}-followup`,
              type: "checkbox",
              id: `${namePrefix}-followup-${index}`,
              dateKey,
              value: option,
              checked: response.followUp?.includes(option),
            })).join("")}
          </div>
        </div>
      `
      : "";

    return `
      <div class="response-widget">
        ${prompt}
        <div class="scale-widget">
          <input
            type="range"
            min="0"
            max="10"
            value="${escapeHtml(response.scale ?? "5")}"
            aria-label="${escapeHtml(interaction.prompt || "Škála")}"
            data-response-date="${escapeHtml(dateKey)}"
            data-response-kind="scale"
          >
          <div class="scale-labels">
            <span>${escapeHtml(interaction.minLabel || "menej")}</span>
            <span>${escapeHtml(interaction.maxLabel || "viac")}</span>
          </div>
        </div>
        ${followUp}
      </div>
    `;
  }

  if (interaction.type === "choice" || interaction.type === "multi") {
    const inputType = interaction.type === "multi" ? "checkbox" : "radio";

    return `
      <div class="response-widget">
        ${prompt}
        <div class="choice-grid">
          ${interaction.options.map((option, index) => renderChoiceOption({
            option,
            name: namePrefix,
            type: inputType,
            id: `${namePrefix}-${index}`,
            dateKey,
            value: option,
            checked: response.options?.includes(option),
          })).join("")}
        </div>
      </div>
    `;
  }

  return "";
}

function renderChoiceOption({ option, name, type, id, dateKey, value, checked }) {
  return `
    <label class="choice-option" for="${escapeHtml(id)}">
      <input
        id="${escapeHtml(id)}"
        type="${type}"
        name="${escapeHtml(name)}"
        value="${escapeHtml(value || option)}"
        data-response-date="${escapeHtml(dateKey)}"
        data-response-kind="${name.includes("followup") ? "followUp" : "options"}"
        ${checked ? "checked" : ""}
      >
      <span>${escapeHtml(option)}</span>
    </label>
  `;
}

function getWeeklyOverview(weekIndex) {
  const overview = window.WEEKLY_OVERVIEWS?.[weekIndex - 1];
  return overview && typeof overview === "object" ? overview : {};
}

function formatEntrySupport(entry) {
  if (!entry?.reveal) {
    return entry?.support || "";
  }

  return `${entry.support || ""}\n\n${entry.reveal}`;
}

function openSheet(name) {
  const sheetMap = {
    archive: refs.archiveSheet,
    schedule: refs.scheduleSheet,
  };
  const targetSheet = sheetMap[name];

  if (!targetSheet) {
    return;
  }

  state.activeSheet = name;
  refs.body.classList.add("sheet-open");
  refs.sheetBackdrop.hidden = false;

  Object.entries(sheetMap).forEach(([sheetName, sheet]) => {
    const isTarget = sheetName === name;
    sheet.classList.toggle("is-open", isTarget);
    sheet.setAttribute("aria-hidden", String(!isTarget));
  });

  syncNavState();
}

function closeSheet() {
  state.activeSheet = null;
  refs.body.classList.remove("sheet-open");
  refs.sheetBackdrop.hidden = true;
  refs.archiveSheet.classList.remove("is-open");
  refs.scheduleSheet.classList.remove("is-open");
  refs.archiveSheet.setAttribute("aria-hidden", "true");
  refs.scheduleSheet.setAttribute("aria-hidden", "true");
  syncNavState();
}

function syncNavState() {
  refs.navItems.forEach((item) => item.classList.remove("active", "is-active"));

  if (!state.activeSheet) {
    refs.homeNav.classList.add("active", "is-active");
    return;
  }

  const activeButton = refs.navItems.find((item) => item.dataset.openSheet === state.activeSheet);
  if (activeButton) {
    activeButton.classList.add("active", "is-active");
  }
}

function buildSchedule(settings) {
  const startDate = parseDateKey(settings.startDate);
  const todayKey = getTodayKey();
  const themes = getProgramThemes();
  const weeks = themes.map((theme, weekIndex) => {
    const weekStart = addDays(startDate, weekIndex * 7);
    const weekEntries = theme.reflections
      .map((reflection, reflectionIndex) => {
        const isoWeekday = Number.isInteger(reflection.day)
          ? reflection.day
          : settings.weekdays[reflectionIndex % settings.weekdays.length];

        if (!settings.weekdays.includes(isoWeekday)) {
          return null;
        }

        const candidate = addDays(weekStart, isoWeekday - 1);
        const dateKey = formatDateKey(candidate);

        return {
          ...reflection,
          dateKey,
          dayLabel: formatDateLong(dateKey),
          isFuture: dateKey > todayKey,
        };
      })
      .filter(Boolean)
      .sort((left, right) => left.dateKey.localeCompare(right.dateKey));

    return {
      index: weekIndex + 1,
      name: theme.name,
      tagline: theme.tagline,
      startDate: formatDateKey(weekStart),
      rangeLabel: `${formatDateShort(formatDateKey(weekStart))} - ${formatDateShort(formatDateKey(addDays(weekStart, 6)))}`,
      entries: weekEntries,
    };
  });

  return {
    weeks,
    entries: weeks.flatMap((week) => week.entries),
  };
}

function getCurrentWeek(weeks, todayKey) {
  const todayDate = parseDateKey(todayKey);
  const matchingWeek = weeks.find((week) => {
    const start = parseDateKey(week.startDate);
    const end = addDays(start, 6);
    return todayDate >= start && todayDate <= end;
  });

  if (matchingWeek) {
    return matchingWeek;
  }

  if (weeks.length === 0) {
    return null;
  }

  const firstWeekStart = parseDateKey(weeks[0].startDate);
  return todayDate < firstWeekStart ? weeks[0] : weeks[weeks.length - 1];
}

function getWeekProgress(week) {
  if (!week) {
    return { done: 0, total: 0 };
  }

  const actionableEntries = week.entries.filter(entryCountsForProgress);

  return {
    total: actionableEntries.length,
    done: actionableEntries.filter((entry) => isCompleted(entry.dateKey)).length,
  };
}

function getIntroState(entries, todayKey) {
  const firstEntry = entries[0] || null;

  if (!firstEntry) {
    return {
      firstEntry: null,
      introDateKey: null,
      isIntroDay: false,
      isAcknowledged: false,
    };
  }

  const introDateKey = shiftDateKey(firstEntry.dateKey, -1);

  return {
    firstEntry,
    introDateKey,
    isIntroDay: introDateKey === todayKey,
    isAcknowledged: state.ui.introAcknowledgedFor === introDateKey,
  };
}

function loadSettings() {
  const serverConfig = getServerProgramConfig();
  const defaults = {
    startDate: PROGRAM_CONFIG.startDate,
    weekdays: [...PROGRAM_CONFIG.weekdays].sort((left, right) => left - right),
    version: PROGRAM_CONFIG.settingsVersion,
  };
  const serverSettings = serverConfig
    ? {
      ...defaults,
      startDate: serverConfig.startDate,
      version: serverConfig.settingsVersion,
    }
    : defaults;
  const urlStartDate = getStartDateFromUrl();

  if (urlStartDate) {
    const urlSettings = {
      ...serverSettings,
      startDate: urlStartDate,
      version: `${urlStartDate}-url-dev`,
    };

    persistState(STORAGE_KEYS.settings, urlSettings);
    localStorage.removeItem(STORAGE_KEYS.progress);
    localStorage.removeItem(STORAGE_KEYS.responses);
    localStorage.removeItem(STORAGE_KEYS.ui);
    cleanStartDateFromUrl();
    return urlSettings;
  }

  return serverSettings;
}

function loadProgress() {
  const stored = safelyReadJson(STORAGE_KEYS.progress);
  return stored && typeof stored === "object" ? stored : {};
}

function loadResponses() {
  const stored = safelyReadJson(STORAGE_KEYS.responses);
  return stored && typeof stored === "object" ? stored : {};
}

function loadUiState() {
  const stored = safelyReadJson(STORAGE_KEYS.ui);
  return stored && typeof stored === "object" ? stored : {};
}

function createDefaultSettings() {
  const today = new Date();
  const startDate = addDays(today, 1);
  const weekdays = [];

  for (let offset = 0; offset < 4; offset += 1) {
    weekdays.push(getIsoWeekday(addDays(startDate, offset)));
  }

  return {
    startDate: formatDateKey(startDate),
    weekdays: [...new Set(weekdays)].sort((left, right) => left - right),
  };
}

function migrateLegacyDemoSettings(settings) {
  const progress = safelyReadJson(STORAGE_KEYS.progress);
  const hasProgress = Boolean(progress && Object.keys(progress).length > 0);
  const ui = safelyReadJson(STORAGE_KEYS.ui);

  if (hasProgress || ui?.introAcknowledgedFor) {
    return settings;
  }

  const today = new Date();
  const legacyWeekdays = [];

  for (let offset = 0; offset < 4; offset += 1) {
    legacyWeekdays.push(getIsoWeekday(addDays(today, offset)));
  }

  const normalizedLegacyWeekdays = [...new Set(legacyWeekdays)].sort((left, right) => left - right);
  const isLegacyDemo =
    settings.startDate === formatDateKey(today) &&
    haveSameItems(settings.weekdays, normalizedLegacyWeekdays);

  return isLegacyDemo ? createDefaultSettings() : settings;
}

function isValidSettings(value) {
  return (
    value &&
    typeof value.startDate === "string" &&
    value.version === PROGRAM_CONFIG.settingsVersion &&
    Array.isArray(value.weekdays) &&
    value.weekdays.length > 0 &&
    value.weekdays.every((day) => Number.isInteger(day) && day >= 1 && day <= 7)
  );
}

function getServerProgramConfig() {
  const config = window.SERVER_PROGRAM_CONFIG;

  if (!config || typeof config !== "object") {
    return null;
  }

  if (!isMondayDateKey(config.startDate) || typeof config.settingsVersion !== "string" || config.settingsVersion === "") {
    return null;
  }

  return {
    startDate: config.startDate,
    settingsVersion: config.settingsVersion,
  };
}

function getStartDateFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const startDate = params.get("startDate") || params.get("start");

  if (!isMondayDateKey(startDate)) {
    return "";
  }

  return startDate;
}

function cleanStartDateFromUrl() {
  const url = new URL(window.location.href);
  url.searchParams.delete("startDate");
  url.searchParams.delete("start");

  if (url.href !== window.location.href) {
    window.history?.replaceState(null, "", url.href);
  }
}

function isMondayDateKey(dateKey) {
  return Boolean(dateKey) && parseDateKey(dateKey).getDay() === 1;
}

function markComplete(dateKey, options = {}) {
  if (!dateKey || dateKey > getTodayKey()) {
    return;
  }

  state.progress = {
    ...state.progress,
    [dateKey]: {
      completedAt: new Date().toISOString(),
      countsForProgress: options.countsForProgress !== false,
    },
  };

  persistState(STORAGE_KEYS.progress, state.progress);
}

function markIntroAcknowledged(introDateKey) {
  if (!introDateKey) {
    return;
  }

  state.ui = {
    ...state.ui,
    introAcknowledgedFor: introDateKey,
  };

  persistState(STORAGE_KEYS.ui, state.ui);
}

function isCompleted(dateKey) {
  return Boolean(state.progress[dateKey]?.completedAt);
}

function entryCountsForProgress(entry) {
  return Boolean(entry && !entry.isPause && entry.day !== 5);
}

function handleResponseChange(event) {
  const input = event.target.closest("[data-response-date]");

  if (!input) {
    return;
  }

  const dateKey = input.dataset.responseDate;
  const kind = input.dataset.responseKind;
  const response = getResponse(dateKey);

  if (kind === "scale") {
    response.scale = input.value;
  }

  if (kind === "options" || kind === "followUp") {
    const container = input.closest(".response-widget") || input.closest(".entry-content") || document;
    response[kind] = Array.from(container.querySelectorAll(`[data-response-date="${cssEscape(dateKey)}"][data-response-kind="${kind}"]:checked`))
      .map((element) => element.value);
  }

  state.responses = {
    ...state.responses,
    [dateKey]: response,
  };

  persistState(STORAGE_KEYS.responses, state.responses);
}

function getResponse(dateKey) {
  if (!dateKey) {
    return {};
  }

  const response = state.responses[dateKey];
  return response && typeof response === "object" ? { ...response } : {};
}

function getProgramThemes() {
  return Array.isArray(window.FINANCIAL_THEMES) ? window.FINANCIAL_THEMES : [];
}

function applyConfiguredContent() {
  const serverContent = window.SERVER_PROGRAM_CONFIG?.content;

  if (isValidContent(serverContent)) {
    window.FINANCIAL_THEMES = serverContent;
    return;
  }

  const storedContent = safelyReadJson(STORAGE_KEYS.content);

  if (isValidContent(storedContent)) {
    window.FINANCIAL_THEMES = storedContent;
  }
}

function isValidContent(value) {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((week) =>
      week &&
      typeof week.name === "string" &&
      Array.isArray(week.reflections) &&
      week.reflections.length > 0
    )
  );
}

function persistState(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function haveSameItems(left, right) {
  return left.length === right.length && left.every((item, index) => item === right[index]);
}

function safelyReadJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

async function handleSharePage() {
  const shareData = {
    title: "Finančný wellbeing",
    text: "Ulož si túto stránku pre rýchly návrat k dennej výzve.",
    url: window.location.href,
  };

  try {
    if (navigator.share) {
      await navigator.share(shareData);
      showToast("Stránka je pripravená na uloženie alebo zdieľanie.");
      return;
    }

    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Link som skopíroval do schránky.");
      return;
    }

    showToast("Použi záložky v prehliadači alebo zdieľanie v mobile.");
  } catch (error) {
    if (error?.name !== "AbortError") {
      showToast("Uloženie stránky skús cez zdieľanie alebo záložky.");
    }
  }
}

function handleDownloadReminders() {
  const schedule = buildSchedule(state.settings);
  const fileContent = buildReminderIcs(schedule.entries);
  const file = new Blob([fileContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");

  link.href = url;
  link.download = "financny-wellbeing-reminders.ics";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  showToast("Reminder do kalendára je stiahnutý.");
}

function buildReminderIcs(entries) {
  const timestamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const events = entries
    .filter((entry) => !entry.isPause)
    .map((entry, index) => {
      const start = `${entry.dateKey.replaceAll("-", "")}T090000`;
      const end = `${entry.dateKey.replaceAll("-", "")}T091000`;
      const summary = escapeIcsText("2 min reset - Financny wellbeing");
      const description = escapeIcsText(`Otvor si dennu vyzvu vo Financnom wellbeing.\n${window.location.href}`);

      return [
        "BEGIN:VEVENT",
        `UID:financny-wellbeing-${entry.dateKey}-${index}@ibv`,
        `DTSTAMP:${timestamp}`,
        `DTSTART:${start}`,
        `DTEND:${end}`,
        `SUMMARY:${summary}`,
        `DESCRIPTION:${description}`,
        "BEGIN:VALARM",
        "TRIGGER:-PT0M",
        "ACTION:DISPLAY",
        `DESCRIPTION:${summary}`,
        "END:VALARM",
        "END:VEVENT",
      ].join("\r\n");
    })
    .join("\r\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//IBV//Financny Wellbeing//SK",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    events,
    "END:VCALENDAR",
  ].join("\r\n");
}

function escapeIcsText(value) {
  return String(value)
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll("\n", "\\n");
}

function showToast(message) {
  refs.toast.textContent = message;
  refs.toast.hidden = false;

  if (state.toastTimer) {
    clearTimeout(state.toastTimer);
  }

  state.toastTimer = window.setTimeout(() => {
    refs.toast.hidden = true;
    state.toastTimer = null;
  }, 2600);
}

function getTodayKey() {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: PROGRAM_CONFIG.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(new Date());
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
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

function shiftDateKey(dateKey, amount) {
  return formatDateKey(addDays(parseDateKey(dateKey), amount));
}

function formatDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getIsoWeekday(date) {
  const weekday = date.getDay();
  return weekday === 0 ? 7 : weekday;
}

function formatDateLong(dateKey) {
  return parseDateKey(dateKey).toLocaleDateString("sk-SK", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function formatDateLongWithPreposition(dateKey) {
  const date = parseDateKey(dateKey);
  const weekday = getIsoWeekday(date);
  const weekdayText = {
    1: "v pondelok",
    2: "v utorok",
    3: "v stredu",
    4: "vo štvrtok",
    5: "v piatok",
    6: "v sobotu",
    7: "v nedeľu",
  }[weekday];

  const dateText = date.toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "long",
  });

  return `${weekdayText} ${dateText}`;
}

function formatDateShort(dateKey) {
  return parseDateKey(dateKey).toLocaleDateString("sk-SK", {
    day: "numeric",
    month: "numeric",
  });
}

function formatDateTime(isoString) {
  if (!isoString) {
    return "";
  }

  return new Date(isoString).toLocaleString("sk-SK", {
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function trimQuestion(question) {
  return question.length > 58 ? `${question.slice(0, 58).trim()}...` : question;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function cssEscape(value) {
  if (window.CSS?.escape) {
    return window.CSS.escape(value);
  }

  return String(value).replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}
