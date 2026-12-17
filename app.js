/* =========================================================
   app.js — draws each page and handles clicks
   Game rules live in game.js, pixel art in sprites.js.
   ========================================================= */

const $ = (sel) => document.querySelector(sel);
let state = loadState();

// Escape text typed by the user before putting it into HTML
function esc(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

/* ---------- Animated pet (blinks every few seconds) ---------- */
function mountPet(canvas, opts = {}) {
  if (!canvas) return null;
  const pet = {
    canvas,
    stage: opts.stage || getStage(state.pet.xp).id,
    sad: !!opts.sad,
    render(blink = false) {
      drawPet(canvas, this.stage, { blink, sad: this.sad });
      canvas.classList.remove("bob", "wobble", "sad-filter");
      if (this.stage === "egg") canvas.classList.add("wobble");
      else if (this.sad) canvas.classList.add("sad-filter");
      else canvas.classList.add("bob");
    }
  };
  pet.render();
  if (opts.animate !== false) {
    setInterval(() => {
      pet.render(true);
      setTimeout(() => pet.render(false), 160);
    }, 3200);
  }
  return pet;
}

/* ---------- Header HUD (level + XP bar) ---------- */
function updateHUD() {
  const xp = state.pet.xp;
  $("#hudLevel").textContent = `LV ${getLevel(xp)}`;
  $("#hudBar").style.width = `${((xp % XP_PER_LEVEL) / XP_PER_LEVEL) * 100}%`;
  const logo = $("#logoPet");
  if (logo) drawPet(logo, getStage(xp).id);
}

/* ---------- Toast message ("+20 XP") ---------- */
let toastTimer;
function toast(message) {
  let box = $("#toast");
  if (!box) {
    box = document.createElement("div");
    box.id = "toast";
    box.className = "toast";
    box.setAttribute("role", "status");
    document.body.appendChild(box);
  }
  box.textContent = message;
  box.classList.remove("hidden");
  // restart the pop animation
  box.style.animation = "none";
  void box.offsetWidth;
  box.style.animation = "";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.add("hidden"), 2200);
}

/* ---------- Evolution pop-up ---------- */
function showEvolution(stage) {
  const backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";
  backdrop.innerHTML = `
    <div class="panel modal" role="dialog" aria-modal="true" aria-labelledby="evoTitle">
      <h2 id="evoTitle">EVOLUTION!</h2>
      <canvas class="pet-canvas flash" width="192" height="192"></canvas>
      <p style="margin:14px 0 18px">${esc(state.pet.name)} became <b style="color:var(--gold)">${stage.name}</b>!</p>
      <button class="btn green" id="evoOk">AWESOME</button>
    </div>`;
  document.body.appendChild(backdrop);
  drawPet(backdrop.querySelector("canvas"), stage.id);
  const close = () => backdrop.remove();
  backdrop.querySelector("#evoOk").addEventListener("click", close);
  backdrop.querySelector("#evoOk").focus();
}

// Show the result of any XP change
function reportEvents(events) {
  if (!events) return;
  if (events.xp > 0) toast(events.bonus ? `+${events.xp} XP! DAY CLEAR BONUS` : `+${events.xp} XP!`);
  else if (events.xp < 0) toast(`${events.xp} XP`);
  if (events.evolved) showEvolution(events.stage);
  updateHUD();
}

/* ---------- What the pet says ---------- */
function petLine() {
  const mood = getMood(state);
  const quests = getTodayQuests(state);
  const left = quests.filter((q) => !q.chapter.done).length;
  const name = state.pet.name;

  if (state.exams.length === 0) return `Hi, I'm ${name}! Add an exam on the Quest board to start.`;
  if (mood === "sad") return "I missed you... Let's clear one quest today?";
  if (left === 0 && quests.length > 0) return "All quests cleared today! You're amazing!";
  if (left === 0) return "No quests today. Try a focus session?";
  return `${left} quest${left > 1 ? "s" : ""} left today. Let's go!`;
}

function evoProgress(xp) {
  const stage = getStage(xp);
  const next = getNextStage(xp);
  if (!next) return { percent: 100, text: "MAX STAGE: LEGEND" };
  const percent = ((xp - stage.min) / (next.min - stage.min)) * 100;
  return { percent, text: `${next.min - xp} XP until ${next.name}` };
}

/* =========================================================
   Page: Home
   ========================================================= */
function initHome() {
  const xp = state.pet.xp;
  const stage = getStage(xp);
  mountPet($("#homePet"), { sad: getMood(state) === "sad" });
  $("#homePetName").textContent = state.pet.name.toUpperCase();
  $("#homeBubble").textContent = petLine();
  $("#homeStatus").textContent = `${stage.name.toUpperCase()} · LV ${getLevel(xp)} · ${xp} XP`;
  const evo = evoProgress(xp);
  $("#homeEvoBar").style.width = `${evo.percent}%`;
  $("#homeEvoText").textContent = evo.text;
}

/* =========================================================
   Page: Quests
   ========================================================= */
function initQuests() {
  const form = $("#examForm");
  const dateInput = $("#examDate");
  dateInput.min = todayStr();

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const subject = $("#examSubject").value.trim();
    const date = dateInput.value;
    const chapters = $("#examChapters").value
      .split("\n")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    // Validation
    let error = "";
    if (!subject) error = "Please enter a subject.";
    else if (!date) error = "Please pick the exam date.";
    else if (diffDays(todayStr(), date) < 0) error = "The exam date can't be in the past.";
    else if (chapters.length === 0) error = "Add at least one chapter.";
    else if (chapters.length > 30) error = "Please keep it to 30 chapters or fewer.";
    $("#examError").textContent = error;
    if (error) return;

    addExam(state, subject, date, chapters);
    form.reset();
    dateInput.min = todayStr();
    toast("NEW EXAM ADDED!");
    renderQuests();
  });

  $("#sampleBtn").addEventListener("click", () => {
    loadSampleExams(state);
    toast("SAMPLE EXAMS LOADED");
    renderQuests();
  });

  // One click handler for every checkbox on the page (event delegation)
  document.addEventListener("change", (e) => {
    const box = e.target.closest("input[data-chapter]");
    if (!box) return;
    const events = toggleChapter(state, box.dataset.exam, box.dataset.chapter);
    reportEvents(events);
    renderQuests();
  });

  document.addEventListener("click", (e) => {
    const del = e.target.closest("[data-delete]");
    if (!del) return;
    const exam = state.exams.find((x) => x.id === del.dataset.delete);
    if (exam && confirm(`Delete "${exam.subject}"? XP you earned stays.`)) {
      deleteExam(state, exam.id);
      renderQuests();
    }
  });

  renderQuests();
}

function questRow(exam, chapter, rightLabel, rightClass = "") {
  return `
    <label class="quest ${chapter.done ? "done" : ""}">
      <input type="checkbox" data-exam="${exam.id}" data-chapter="${chapter.id}" ${chapter.done ? "checked" : ""}>
      <span class="quest-name">${esc(chapter.name)}</span>
      ${rightLabel}
    </label>`;
}

function renderQuests() {
  // --- Today ---
  const quests = getTodayQuests(state);
  const done = quests.filter((q) => q.chapter.done).length;
  $("#todayTitle").textContent = `TODAY · ${prettyDate(todayStr()).toUpperCase()}`;
  $("#todayBar").style.width = quests.length ? `${(done / quests.length) * 100}%` : "0%";
  $("#todayText").textContent = quests.length
    ? `${done} / ${quests.length} quests cleared${done === quests.length ? " · DAY CLEAR!" : ""}`
    : "";
  $("#todayList").innerHTML = quests.length
    ? quests.map((q) => questRow(q.exam, q.chapter, `<span class="quest-tag">${esc(q.exam.subject)}</span>`)).join("")
    : `<div class="empty">No quests for today.<br>Add an exam or load the samples.</div>`;

  // --- All exams, nearest first ---
  const exams = [...state.exams].sort((a, b) => a.date.localeCompare(b.date));
  $("#sampleBtn").classList.toggle("hidden", state.exams.length > 0);

  if (exams.length === 0) {
    $("#examList").innerHTML = `<div class="empty">No exams yet.</div>`;
    return;
  }

  $("#examList").innerHTML = exams.map((exam) => {
    const status = getExamStatus(exam);
    const daysLeft = diffDays(todayStr(), exam.date);
    const plan = planExam(exam);
    const doneCount = exam.chapters.filter((c) => c.done).length;

    let badge = `<span class="dday ${daysLeft <= 3 ? "soon" : ""}">${daysLeft === 0 ? "D-DAY" : "D-" + daysLeft}</span>`;
    if (status === "cleared") badge = `<span class="dday cleared">CLEARED</span>`;
    if (status === "past") badge = `<span class="dday past">FINISHED</span>`;

    const rows = exam.chapters.map((ch) => {
      let label;
      if (ch.done) label = `<span class="chapter-date">✓ done</span>`;
      else if (plan[ch.id] === todayStr()) label = `<span class="chapter-date today">TODAY</span>`;
      else if (plan[ch.id]) label = `<span class="chapter-date">${prettyDate(plan[ch.id])}</span>`;
      else label = `<span class="chapter-date">missed</span>`;
      return questRow(exam, ch, label);
    }).join("");

    return `
      <div class="panel exam-card">
        <div class="exam-head">
          <div>
            <h3>${esc(exam.subject)}</h3>
            <p class="exam-meta">Exam: ${prettyDate(exam.date)} · ${doneCount}/${exam.chapters.length} chapters</p>
          </div>
          ${badge}
        </div>
        <div class="bar gold" style="margin-bottom:14px"><div class="bar-fill" style="width:${(doneCount / exam.chapters.length) * 100}%"></div></div>
        ${rows}
        <button class="btn red small" data-delete="${exam.id}" style="margin-top:8px">DELETE</button>
      </div>`;
  }).join("");
}

/* =========================================================
   Page: Focus timer
   ========================================================= */
function initFocus() {
  const pet = mountPet($("#focusPet"), { sad: getMood(state) === "sad" });
  const display = $("#timerDisplay");
  const bar = $("#timerBar");
  const bubble = $("#focusBubble");
  const startBtn = $("#startBtn");
  const pauseBtn = $("#pauseBtn");
  const quitBtn = $("#quitBtn");

  let preset = "25";        // selected preset
  let totalMs = 25 * 60000; // length of the session
  let remainingMs = totalMs;
  let endTime = null;       // when the running timer reaches 0
  let ticker = null;

  const LINES = ["Focus... focus...", "You're doing great!", "Almost there!", "Reading reading...", "Don't check your phone!"];

  function sessionInfo() {
    if (preset === "demo") return { ms: 10000, minutes: 0, xp: 5 };
    const m = Number(preset);
    return { ms: m * 60000, minutes: m, xp: m * XP_RULES.perFocusMinute };
  }

  function show() {
    const sec = Math.ceil(remainingMs / 1000);
    display.textContent = `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
    bar.style.width = `${((totalMs - remainingMs) / totalMs) * 100}%`;
    $("#timerReward").textContent = `Reward: +${sessionInfo().xp} XP`;
  }

  function setButtons(mode) {
    // mode: idle | running | paused
    startBtn.classList.toggle("hidden", mode !== "idle");
    pauseBtn.classList.toggle("hidden", mode === "idle");
    quitBtn.classList.toggle("hidden", mode === "idle");
    pauseBtn.textContent = mode === "paused" ? "RESUME" : "PAUSE";
    document.querySelectorAll(".preset").forEach((b) => (b.disabled = mode !== "idle"));
  }

  function reset() {
    clearInterval(ticker);
    endTime = null;
    totalMs = sessionInfo().ms;
    remainingMs = totalMs;
    setButtons("idle");
    show();
  }

  function tick() {
    // Uses the clock, so the timer stays correct even if the tab sleeps
    remainingMs = Math.max(0, endTime - Date.now());
    show();
    if (Math.random() < 0.02) bubble.textContent = LINES[Math.floor(Math.random() * LINES.length)];
    if (remainingMs === 0) complete();
  }

  function run() {
    endTime = Date.now() + remainingMs;
    clearInterval(ticker);
    ticker = setInterval(tick, 250);
    setButtons("running");
  }

  function complete() {
    clearInterval(ticker);
    const info = sessionInfo();
    const result = finishFocus(state, info.minutes, info.xp);
    bubble.textContent = "Session complete! I feel stronger!";
    pet.sad = false;
    pet.stage = getStage(state.pet.xp).id;
    pet.render();
    reportEvents({ xp: info.xp, evolved: result.evolved, stage: result.stage });
    reset();
  }

  document.querySelectorAll(".preset").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".preset").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      preset = btn.dataset.min;
      reset();
    });
  });

  startBtn.addEventListener("click", () => {
    bubble.textContent = "Let's study together!";
    run();
  });

  pauseBtn.addEventListener("click", () => {
    if (endTime && pauseBtn.textContent === "PAUSE") {
      clearInterval(ticker);
      remainingMs = Math.max(0, endTime - Date.now());
      setButtons("paused");
      bubble.textContent = "Taking a short break?";
    } else {
      run();
      bubble.textContent = "Back to work!";
    }
  });

  quitBtn.addEventListener("click", () => {
    bubble.textContent = "Aww... we'll try again later.";
    reset();
  });

  reset();
}

/* =========================================================
   Page: My Pet
   ========================================================= */
function initPet() {
  const pet = mountPet($("#bigPet"), { sad: getMood(state) === "sad" });

  function render() {
    const xp = state.pet.xp;
    const stage = getStage(xp);
    pet.stage = stage.id;
    pet.sad = getMood(state) === "sad";
    pet.render();

    $("#petStageTitle").textContent = `${state.pet.name.toUpperCase()} · ${stage.name.toUpperCase()}`;
    $("#petBubble").textContent = petLine();
    $("#petName").value = state.pet.name;
    $("#petLevel").textContent = `LV ${getLevel(xp)} · ${stage.name.toUpperCase()}`;
    const evo = evoProgress(xp);
    $("#petEvoBar").style.width = `${evo.percent}%`;
    $("#petEvoText").textContent = evo.text;

    const chaptersDone = state.exams.reduce((n, e) => n + e.chapters.filter((c) => c.done).length, 0);
    $("#statXp").textContent = xp;
    $("#statStreak").textContent = `${getStreak(state)} day${getStreak(state) === 1 ? "" : "s"}`;
    $("#statChapters").textContent = chaptersDone;
    $("#statFocus").textContent = state.focusMinutes;

    // Evolution path: stages not reached yet are dark silhouettes
    $("#evoPath").innerHTML = STAGES.map((s) => `
      <div class="evo ${s.id === stage.id ? "current" : ""}">
        <canvas width="64" height="64" data-stage="${s.id}"></canvas>
        <div class="pixel">${xp >= s.min ? s.name.toUpperCase() : "???"}</div>
        <small>${s.min} XP</small>
      </div>`).join("");
    document.querySelectorAll("#evoPath canvas").forEach((c) => {
      const s = STAGES.find((x) => x.id === c.dataset.stage);
      drawPet(c, s.id, { silhouette: xp < s.min });
    });
    updateHUD();
  }

  $("#renameForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#petName").value.trim();
    if (!name) return;
    state.pet.name = name.slice(0, 12);
    saveState(state);
    toast("NAME SAVED!");
    render();
  });

  $("#resetBtn").addEventListener("click", () => {
    if (confirm("Reset the game? Your pet, XP and exams will be deleted.")) {
      state = defaultState();
      saveState(state);
      toast("NEW GAME");
      render();
    }
  });

  render();
}

/* ---------- Start the right page ---------- */
document.addEventListener("DOMContentLoaded", () => {
  updateHUD();
  const page = document.body.dataset.page;
  if (page === "index") initHome();
  if (page === "quests") initQuests();
  if (page === "focus") initFocus();
  if (page === "pet") initPet();
});
