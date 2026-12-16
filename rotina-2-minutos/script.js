/* ==========================================================================
   CONFIGURAÇÃO INICIAL & ESTADO PERSISTENTE (LOCALSTORAGE)
   ========================================================================== */
const STORAGE_KEY = "rotina_2_minutos_v1";
const THEME_KEY = "rotina_2_minutos_theme";

const PILLAR_META = {
  corpo: {
    id: "corpo",
    name: "Corpo",
    icon: "⚡",
    placeholder: "Ex.: 10 agachamentos, cuidar das unhas..."
  },
  mente: {
    id: "mente",
    name: "Mente",
    icon: "🧠",
    placeholder: "Ex.: Campo Minado, álgebra linear, RemNote..."
  },
  ambiente: {
    id: "ambiente",
    name: "Ambiente",
    icon: "🏠",
    placeholder: "Ex.: Limpar mesa, guardar livros..."
  }
};

const DEFAULT_OPTIONS = {
  corpo: [
    { id: "c1", text: "Flexões ou agachamentos", lastDoneDate: null },
    { id: "c2", text: "Alongamento / mobilidade", lastDoneDate: null },
    { id: "c3", text: "Cuidado físico rápido (unhas, barba, pele)", lastDoneDate: null },
    { id: "c4", text: "Caminhada leve / postura", lastDoneDate: null }
  ],
  mente: [
    { id: "m1", text: "Programação (código, projeto ou estudo)", lastDoneDate: null },
    { id: "m2", text: "Matemática (exercício ou leitura teórica)", lastDoneDate: null },
    { id: "m3", text: "Inglês (vocabulário ou leitura)", lastDoneDate: null },
    { id: "m4", text: "Leitura geral (algumas páginas)", lastDoneDate: null }
  ],
  ambiente: [
    { id: "a1", text: "Dobrar ou guardar roupas", lastDoneDate: null },
    { id: "a2", text: "Organizar mesa / bancada", lastDoneDate: null },
    { id: "a3", text: "Recolher itens fora do lugar", lastDoneDate: null },
    { id: "a4", text: "Lavar louça rápida / tirar lixo", lastDoneDate: null }
  ]
};

// Estado em memória dos cronômetros de 2 minutos (não precisa persistir entre reloads)
const timers = {
  corpo: { remaining: 120, intervalId: null, running: false, finished: false },
  mente: { remaining: 120, intervalId: null, running: false, finished: false },
  ambiente: { remaining: 120, intervalId: null, running: false, finished: false }
};

// Estado de abertura do cardápio por pilar
const menuOpenState = {
  corpo: false,
  mente: false,
  ambiente: false
};

/* ==========================================================================
   UTILITÁRIOS DE DATA LOCAL (YYYY-MM-DD)
   ========================================================================== */
function getLocalDateKey(dateObj = new Date()) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseLocalDateKey(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function diffDaysFromToday(dateKey, todayKey) {
  if (!dateKey) return null;
  const d1 = parseLocalDateKey(dateKey);
  const d2 = parseLocalDateKey(todayKey);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((d2 - d1) / msPerDay);
}

function formatRecencyLabel(lastDoneDate, todayKey) {
  if (!lastDoneDate) return "Nunca feita";
  const diff = diffDaysFromToday(lastDoneDate, todayKey);
  if (diff === 0) return "Feita hoje";
  if (diff === 1) return "Feita ontem";
  if (diff > 1) return `Há ${diff} dias`;
  return `Em ${lastDoneDate}`;
}

function formatDisplayDate(dateObj = new Date()) {
  return dateObj.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function formatShortDate(dateKey, todayKey) {
  const diff = diffDaysFromToday(dateKey, todayKey);
  if (diff === 0) return "Hoje";
  if (diff === 1) return "Ontem";
  const d = parseLocalDateKey(dateKey);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

/* ==========================================================================
   GERENCIAMENTO DE ESTADO & PERSISTÊNCIA
   ========================================================================== */
function createInitialState() {
  const todayKey = getLocalDateKey();
  const options = JSON.parse(JSON.stringify(DEFAULT_OPTIONS));
  return {
    options,
    days: {
      [todayKey]: createEmptyDayRecord(options, todayKey)
    }
  };
}

function pickLeastRecentlyUsedOption(optionsList, excludeId = null) {
  if (!optionsList || optionsList.length === 0) return null;
  const candidates = optionsList.length > 1 && excludeId
    ? optionsList.filter(o => o.id !== excludeId)
    : optionsList;

  const sorted = [...candidates].sort((a, b) => {
    if (!a.lastDoneDate && !b.lastDoneDate) return 0;
    if (!a.lastDoneDate) return -1;
    if (!b.lastDoneDate) return 1;
    return a.lastDoneDate.localeCompare(b.lastDoneDate);
  });

  return sorted[0];
}

function createEmptyDayRecord(options, todayKey) {
  const record = {};
  for (const pillarKey of ["corpo", "mente", "ambiente"]) {
    const suggested = pickLeastRecentlyUsedOption(options[pillarKey]);
    record[pillarKey] = {
      selectedOptionId: suggested ? suggested.id : null,
      activityText: suggested ? suggested.text : "",
      completed: false
    };
  }
  return record;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialState();
      saveState(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.options || !parsed.days) {
      throw new Error("Estrutura inválida");
    }
    ensureTodayRecord(parsed);
    return parsed;
  } catch (err) {
    console.warn("Erro ao ler localStorage, iniciando estado padrão:", err);
    const fresh = createInitialState();
    saveState(fresh);
    return fresh;
  }
}

function saveState(stateObj) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stateObj));
  } catch (err) {
    console.error("Erro ao salvar no localStorage:", err);
    showToast("Não foi possível salvar localmente.");
  }
}

function ensureTodayRecord(stateObj) {
  const todayKey = getLocalDateKey();
  if (!stateObj.days[todayKey]) {
    stateObj.days[todayKey] = createEmptyDayRecord(stateObj.options, todayKey);
    saveState(stateObj);
  }
  return todayKey;
}

let appState = loadState();

/* ==========================================================================
   SOM SUAVE AO TERMINAR 2 MINUTOS (WEB AUDIO API - SEM DEPENDÊNCIAS)
   ========================================================================== */
function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const freqs = [523.25, 659.25];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.18);

      gain.gain.setValueAtTime(0.001, now + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.18 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.18 + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.18);
      osc.stop(now + idx * 0.18 + 0.6);
    });
  } catch (e) {}
}

/* ==========================================================================
   AÇÕES DO USUÁRIO
   ========================================================================== */
function showToast(message) {
  const toastEl = document.getElementById("toast");
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastEl._hideTimeout);
  toastEl._hideTimeout = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 2600);
}

function selectActivityForToday(pillarKey, optionId) {
  const todayKey = ensureTodayRecord(appState);
  const opt = appState.options[pillarKey].find(o => o.id === optionId);
  if (!opt) return;

  const dayPillar = appState.days[todayKey][pillarKey];
  dayPillar.selectedOptionId = opt.id;
  dayPillar.activityText = opt.text;

  if (dayPillar.completed) {
    opt.lastDoneDate = todayKey;
  }

  saveState(appState);
  renderAll();
}

function suggestNextActivity(pillarKey) {
  const todayKey = ensureTodayRecord(appState);
  const dayPillar = appState.days[todayKey][pillarKey];
  const nextOpt = pickLeastRecentlyUsedOption(
    appState.options[pillarKey],
    dayPillar.selectedOptionId
  );
  if (!nextOpt) {
    showToast("Adicione pelo menos uma opção no cardápio.");
    return;
  }
  selectActivityForToday(pillarKey, nextOpt.id);
  showToast(`Sugestão para ${PILLAR_META[pillarKey].name}: ${nextOpt.text}`);
}

function recalculateOptionLastDone(pillarKey, optionId) {
  let latestDate = null;
  const sortedDates = Object.keys(appState.days).sort().reverse();
  for (const dateKey of sortedDates) {
    const entry = appState.days[dateKey][pillarKey];
    if (entry && entry.completed && entry.selectedOptionId === optionId) {
      latestDate = dateKey;
      break;
    }
  }
  const opt = appState.options[pillarKey].find(o => o.id === optionId);
  if (opt) {
    opt.lastDoneDate = latestDate;
  }
}

function togglePillarCompletion(pillarKey) {
  const todayKey = ensureTodayRecord(appState);
  const dayPillar = appState.days[todayKey][pillarKey];

  if (!dayPillar.activityText && appState.options[pillarKey].length > 0) {
    const first = appState.options[pillarKey][0];
    dayPillar.selectedOptionId = first.id;
    dayPillar.activityText = first.text;
  }

  if (!dayPillar.activityText) {
    showToast("Escolha ou adicione uma atividade primeiro.");
    return;
  }

  dayPillar.completed = !dayPillar.completed;

  if (dayPillar.selectedOptionId) {
    if (dayPillar.completed) {
      const opt = appState.options[pillarKey].find(o => o.id === dayPillar.selectedOptionId);
      if (opt) opt.lastDoneDate = todayKey;
    } else {
      recalculateOptionLastDone(pillarKey, dayPillar.selectedOptionId);
    }
  }

  if (dayPillar.completed && timers[pillarKey].running) {
    clearInterval(timers[pillarKey].intervalId);
    timers[pillarKey].running = false;
  }

  saveState(appState);
  renderAll();

  if (dayPillar.completed) {
    const doneCount = ["corpo", "mente", "ambiente"].filter(
      k => appState.days[todayKey][k].completed
    ).length;
    if (doneCount === 3) {
      showToast("3/3 concluídos! Dia fechado com sucesso.");
    } else {
      showToast(`${PILLAR_META[pillarKey].name} concluído (${doneCount}/3 hoje).`);
    }
  }
}

function addCustomOption(pillarKey, text) {
  const clean = text.trim();
  if (!clean) return;

  const newOption = {
    id: `${pillarKey[0]}_${Date.now()}`,
    text: clean,
    lastDoneDate: null
  };

  appState.options[pillarKey].push(newOption);

  const todayKey = ensureTodayRecord(appState);
  if (!appState.days[todayKey][pillarKey].selectedOptionId) {
    appState.days[todayKey][pillarKey].selectedOptionId = newOption.id;
    appState.days[todayKey][pillarKey].activityText = newOption.text;
  }

  saveState(appState);
  renderAll();
  showToast("Nova opção adicionada ao cardápio!");
}

function removeOption(pillarKey, optionId) {
  const list = appState.options[pillarKey];
  if (list.length <= 1) {
    showToast("Mantenha pelo menos 1 opção no cardápio.");
    return;
  }

  appState.options[pillarKey] = list.filter(o => o.id !== optionId);

  const todayKey = ensureTodayRecord(appState);
  const dayPillar = appState.days[todayKey][pillarKey];
  if (dayPillar.selectedOptionId === optionId && !dayPillar.completed) {
    const fallback = pickLeastRecentlyUsedOption(appState.options[pillarKey]);
    dayPillar.selectedOptionId = fallback ? fallback.id : null;
    dayPillar.activityText = fallback ? fallback.text : "";
  }

  saveState(appState);
  renderAll();
  showToast("Opção removida.");
}

/* ==========================================================================
   CRONÔMETRO DE 2 MINUTOS POR PILAR
   ========================================================================== */
function formatSeconds(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function toggleTimer(pillarKey) {
  const t = timers[pillarKey];
  if (t.running) {
    clearInterval(t.intervalId);
    t.running = false;
    renderAll();
    return;
  }

  if (t.remaining <= 0) {
    t.remaining = 120;
    t.finished = false;
  }

  t.running = true;
  t.intervalId = setInterval(() => {
    t.remaining -= 1;
    if (t.remaining <= 0) {
      t.remaining = 0;
      t.running = false;
      t.finished = true;
      clearInterval(t.intervalId);
      playGentleChime();
      showToast(`2 minutos de ${PILLAR_META[pillarKey].name} completos!`);
    }
    updateTimerDomOnly(pillarKey);
  }, 1000);

  renderAll();
}

function resetTimer(pillarKey) {
  const t = timers[pillarKey];
  clearInterval(t.intervalId);
  t.remaining = 120;
  t.running = false;
  t.finished = false;
  renderAll();
}

function updateTimerDomOnly(pillarKey) {
  const displayEl = document.getElementById(`timer-display-${pillarKey}`);
  const btnEl = document.getElementById(`timer-toggle-${pillarKey}`);
  const t = timers[pillarKey];
  if (!displayEl || !btnEl) return;

  displayEl.textContent = formatSeconds(t.remaining);
  displayEl.className = "timer-display" + (t.running ? " running" : "") + (t.finished ? " finished" : "");
  btnEl.textContent = t.running ? "Pausar" : (t.finished ? "Reiniciar" : "Iniciar");
}

/* ==========================================================================
   RENDERIZAÇÃO DA INTERFACE
   ========================================================================== */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderSummary(todayKey) {
  const todayRecord = appState.days[todayKey];
  const completedCount = ["corpo", "mente", "ambiente"].filter(
    k => todayRecord[k].completed
  ).length;

  const labelEl = document.getElementById("progressLabel");
  const hintEl = document.getElementById("progressHint");
  const fillEl = document.getElementById("progressFill");

  fillEl.style.width = `${Math.round((completedCount / 3) * 100)}%`;

  if (completedCount === 3) {
    labelEl.textContent = "3/3 — Dia concluído!";
    labelEl.classList.add("done");
    hintEl.textContent = "Você manteve Corpo, Mente e Ambiente em movimento hoje.";
  } else {
    labelEl.textContent = `${completedCount}/3 concluídos hoje`;
    labelEl.classList.remove("done");
    hintEl.textContent = completedCount === 0
      ? "Sem horário fixo — encaixe 2 min quando surgir uma brecha."
      : `Falta${3 - completedCount === 1 ? "" : "m"} ${3 - completedCount} para fechar o dia.`;
  }

  let fullDays = 0;
  let activeDays = 0;
  for (const dateKey of Object.keys(appState.days)) {
    const d = appState.days[dateKey];
    const count = ["corpo", "mente", "ambiente"].filter(k => d[k] && d[k].completed).length;
    if (count >= 1) activeDays += 1;
    if (count === 3) fullDays += 1;
  }

  document.getElementById("fullDaysStat").textContent = fullDays;
  document.getElementById("activeDaysStat").textContent = activeDays;
}

function renderPillars(todayKey) {
  const grid = document.getElementById("pillarsGrid");
  const todayRecord = appState.days[todayKey];

  grid.innerHTML = ["corpo", "mente", "ambiente"].map(pillarKey => {
    const meta = PILLAR_META[pillarKey];
    const dayPillar = todayRecord[pillarKey];
    const options = appState.options[pillarKey];
    const selectedOpt = options.find(o => o.id === dayPillar.selectedOptionId);
    const recencyText = selectedOpt
      ? formatRecencyLabel(selectedOpt.lastDoneDate, todayKey)
      : "Atividade personalizada";

    const t = timers[pillarKey];
    const isMenuOpen = menuOpenState[pillarKey];

    const optionsHtml = options.map(opt => {
      const isSelected = opt.id === dayPillar.selectedOptionId;
      const recency = formatRecencyLabel(opt.lastDoneDate, todayKey);
      return `
        <div class="option-item ${isSelected ? "active" : ""}">
          <button
            type="button"
            class="option-select-area"
            data-action="select-option"
            data-pillar="${pillarKey}"
            data-id="${opt.id}"
            title="Escolher esta atividade para hoje"
          >
            <span class="option-title">${escapeHtml(opt.text)}</span>
            <span class="option-recency">${recency}</span>
          </button>
          <div class="option-actions">
            <button
              type="button"
              class="option-action-btn delete"
              data-action="delete-option"
              data-pillar="${pillarKey}"
              data-id="${opt.id}"
              title="Remover opção"
            >✕</button>
          </div>
        </div>
      `;
    }).join("");

    return `
      <article class="pillar-card ${dayPillar.completed ? "completed" : ""}" data-pillar="${pillarKey}">
        <div class="pillar-top">
          <div class="pillar-title-wrap">
            <span class="pillar-icon" aria-hidden="true">${meta.icon}</span>
            <h2 class="pillar-name">${meta.name}</h2>
          </div>
          <span class="pillar-status-tag">
            ${dayPillar.completed ? "✓ Concluído" : "Pendente"}
          </span>
        </div>

        <div class="selected-box">
          <div class="selected-label-row">
            <span>Escolha de hoje (2 min)</span>
            <button
              type="button"
              class="suggest-btn"
              data-action="suggest-next"
              data-pillar="${pillarKey}"
              title="Sugerir uma opção que você não faz há mais tempo"
            >↻ Sugerir próxima</button>
          </div>
          <div class="selected-activity-text">
            ${escapeHtml(dayPillar.activityText || "Nenhuma opção selecionada")}
          </div>
          <div class="selected-meta">Histórico desta opção: <strong>${recencyText}</strong></div>
        </div>

        <div class="timer-row">
          <div>
            <span class="timer-display ${t.running ? "running" : ""} ${t.finished ? "finished" : ""}" id="timer-display-${pillarKey}">
              ${formatSeconds(t.remaining)}
            </span>
          </div>
          <div class="timer-controls">
            <button
              type="button"
              class="mini-btn"
              id="timer-toggle-${pillarKey}"
              data-action="timer-toggle"
              data-pillar="${pillarKey}"
            >${t.running ? "Pausar" : (t.finished ? "Reiniciar" : "Iniciar")}</button>
            <button
              type="button"
              class="mini-btn"
              data-action="timer-reset"
              data-pillar="${pillarKey}"
              title="Zerar para 02:00"
            >02:00</button>
          </div>
        </div>

        <button
          type="button"
          class="complete-btn"
          data-action="toggle-complete"
          data-pillar="${pillarKey}"
        >
          ${dayPillar.completed ? "✓ Feito hoje (clique para desfazer)" : "Marcar como feito (2 min)"}
        </button>

        <div class="menu-section">
          <button
            type="button"
            class="menu-toggle"
            data-action="toggle-menu"
            data-pillar="${pillarKey}"
            aria-expanded="${isMenuOpen}"
          >
            <span>Cardápio de opções (${options.length})</span>
            <span>${isMenuOpen ? "▲" : "▼"}</span>
          </button>

          <div class="menu-body ${isMenuOpen ? "" : "collapsed"}">
            ${optionsHtml}
            <form class="add-option-form" data-pillar="${pillarKey}">
              <input
                type="text"
                class="add-option-input"
                placeholder="${meta.placeholder}"
                maxlength="90"
                required
              />
              <button type="submit" class="add-option-btn">+ Add</button>
            </form>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

function renderHistory(todayKey) {
  const listEl = document.getElementById("historyList");
  const dateKeys = Object.keys(appState.days)
    .sort()
    .reverse()
    .slice(0, 14);

  if (dateKeys.length === 0) {
    listEl.innerHTML = `<p class="history-subtitle">Nenhum registro ainda.</p>`;
    return;
  }

  listEl.innerHTML = dateKeys.map(dateKey => {
    const day = appState.days[dateKey];
    const doneCount = ["corpo", "mente", "ambiente"].filter(
      k => day[k] && day[k].completed
    ).length;

    const chipsHtml = ["corpo", "mente", "ambiente"].map(pillarKey => {
      const item = day[pillarKey];
      const label = PILLAR_META[pillarKey].name;
      if (item && item.completed) {
        return `<span class="history-chip done-${pillarKey}">✓ <strong>${label}:</strong> ${escapeHtml(item.activityText)}</span>`;
      }
      return `<span class="history-chip pending">${label}: —</span>`;
    }).join("");

    return `
      <div class="history-row">
        <div class="history-date">
          <span>${formatShortDate(dateKey, todayKey)}</span>
          <span class="pillar-status-tag">${doneCount}/3</span>
        </div>
        <div class="history-pills">${chipsHtml}</div>
      </div>
    `;
  }).join("");
}

function renderAll() {
  const todayKey = ensureTodayRecord(appState);
  document.getElementById("todayDateLabel").textContent = formatDisplayDate(new Date());
  renderSummary(todayKey);
  renderPillars(todayKey);
  renderHistory(todayKey);
}

/* ==========================================================================
   EVENTOS DE INTERAÇÃO (DELEGAÇÃO)
   ========================================================================== */
document.getElementById("pillarsGrid").addEventListener("click", e => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;

  const action = btn.dataset.action;
  const pillar = btn.dataset.pillar;
  const id = btn.dataset.id;

  if (action === "toggle-complete") togglePillarCompletion(pillar);
  else if (action === "suggest-next") suggestNextActivity(pillar);
  else if (action === "select-option") selectActivityForToday(pillar, id);
  else if (action === "delete-option") removeOption(pillar, id);
  else if (action === "timer-toggle") toggleTimer(pillar);
  else if (action === "timer-reset") resetTimer(pillar);
  else if (action === "toggle-menu") {
    menuOpenState[pillar] = !menuOpenState[pillar];
    renderAll();
  }
});

document.getElementById("pillarsGrid").addEventListener("submit", e => {
  const form = e.target.closest(".add-option-form");
  if (!form) return;
  e.preventDefault();
  const pillar = form.dataset.pillar;
  const input = form.querySelector(".add-option-input");
  if (input && input.value.trim()) {
    addCustomOption(pillar, input.value);
  }
});

/* ==========================================================================
   TEMA CLARO / ESCURO
   ========================================================================== */
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const isDark = theme === "dark";
  document.getElementById("themeIcon").textContent = isDark ? "☀️" : "🌙";
  document.getElementById("themeLabel").textContent = isDark ? "Claro" : "Escuro";
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (e) {}
}

(function initTheme() {
  let savedTheme = null;
  try {
    savedTheme = localStorage.getItem(THEME_KEY);
  } catch (e) {}
  if (!savedTheme) {
    savedTheme = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  applyTheme(savedTheme);
})();

document.getElementById("themeToggleBtn").addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  applyTheme(current === "dark" ? "light" : "dark");
});

/* ==========================================================================
   BACKUP JSON (EXPORTAR / IMPORTAR)
   ========================================================================== */
const backupModal = document.getElementById("backupModal");

document.getElementById("backupOpenBtn").addEventListener("click", () => {
  backupModal.classList.add("open");
});

document.getElementById("backupCloseBtn").addEventListener("click", () => {
  backupModal.classList.remove("open");
});

backupModal.addEventListener("click", e => {
  if (e.target === backupModal) {
    backupModal.classList.remove("open");
  }
});

document.getElementById("exportJsonBtn").addEventListener("click", () => {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: "Rotina 2 Minutos",
    data: appState
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `rotina-2-minutos-backup-${getLocalDateKey()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast("Backup JSON baixado!");
});

document.getElementById("importJsonTriggerBtn").addEventListener("click", () => {
  document.getElementById("importJsonInput").click();
});

document.getElementById("importJsonInput").addEventListener("change", e => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = event => {
    try {
      const parsed = JSON.parse(event.target.result);
      const importedData = parsed.data ? parsed.data : parsed;
      if (!importedData.options || !importedData.days) {
        throw new Error("Formato de backup inválido.");
      }
      appState = importedData;
      ensureTodayRecord(appState);
      saveState(appState);
      renderAll();
      backupModal.classList.remove("open");
      showToast("Backup restaurado com sucesso!");
    } catch (err) {
      showToast("Arquivo inválido. Verifique o JSON selecionado.");
    } finally {
      e.target.value = "";
    }
  };
  reader.readAsText(file);
});

/* ==========================================================================
   VIRADA AUTOMÁTICA DE DIA (SE A ABA FICAR ABERTA DE UM DIA PARA O OUTRO)
   ========================================================================== */
let currentRenderedDate = getLocalDateKey();
setInterval(() => {
  const nowKey = getLocalDateKey();
  if (nowKey !== currentRenderedDate) {
    currentRenderedDate = nowKey;
    ensureTodayRecord(appState);
    renderAll();
  }
}, 30000);

// Inicialização
renderAll();
