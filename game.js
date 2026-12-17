/* =========================================================
   game.js — game state and rules (no page drawing here)
   Everything is saved in localStorage, so no server is needed.
   ========================================================= */

const SAVE_KEY = "studyPetSave";

/* Evolution stages: the pet evolves when total XP reaches "min" */
const STAGES = [
  { id: "egg",    name: "Egg",    min: 0 },
  { id: "baby",   name: "Baby",   min: 50 },
  { id: "teen",   name: "Teen",   min: 150 },
  { id: "adult",  name: "Adult",  min: 350 },
  { id: "legend", name: "Legend", min: 700 }
];

/* XP rewards */
const XP_RULES = {
  chapter: 20,       // finish one chapter (quest)
  dailyClear: 15,    // finish every quest planned for today
  perFocusMinute: 1  // each minute of a completed focus session
};

const XP_PER_LEVEL = 50;

/* ---------- Saving and loading ---------- */
function defaultState() {
  return {
    pet: { name: "Bit", xp: 0 },
    exams: [],          // { id, subject, date, chapters: [{ id, name, done, doneDate }] }
    studyDays: [],      // dates (YYYY-MM-DD) when the user studied
    bonusDays: [],      // dates when the daily-clear bonus was already given
    focusMinutes: 0,
    sessions: 0
  };
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (saved && saved.pet && Array.isArray(saved.exams)) {
      return { ...defaultState(), ...saved };
    }
  } catch (e) {
    // broken or blocked storage -> start a new game
  }
  return defaultState();
}

function saveState(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (e) {
    // storage full or blocked: the game still works until the page closes
  }
}

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/* ---------- Dates (always local time, format YYYY-MM-DD) ---------- */
function toDateStr(d) {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function todayStr() {
  return toDateStr(new Date());
}

function parseDate(str) {
  const [y, m, d] = str.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function addDays(str, n) {
  const d = parseDate(str);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

// Whole days from date a to date b (b - a)
function diffDays(a, b) {
  return Math.round((parseDate(b) - parseDate(a)) / 86400000);
}

function prettyDate(str) {
  const d = parseDate(str);
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

/* ---------- Pet: stage, level, mood, streak ---------- */
function getStage(xp) {
  let stage = STAGES[0];
  STAGES.forEach((s) => { if (xp >= s.min) stage = s; });
  return stage;
}

function getNextStage(xp) {
  return STAGES.find((s) => s.min > xp) || null;
}

function getLevel(xp) {
  return Math.floor(xp / XP_PER_LEVEL) + 1;
}

// Mood depends on how long ago the user last studied
function getMood(state) {
  if (state.studyDays.length === 0) return "new";
  const last = [...state.studyDays].sort().pop();
  const gap = diffDays(last, todayStr());
  if (gap <= 0) return "happy";
  if (gap === 1) return "okay";
  return "sad";
}

// Number of days in a row with study, ending today (or yesterday)
function getStreak(state) {
  const days = new Set(state.studyDays);
  let day = todayStr();
  if (!days.has(day)) day = addDays(day, -1);
  let streak = 0;
  while (days.has(day)) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

/* ---------- Planner: spread chapters over the days left ----------
   Unfinished chapters are spread evenly from today until the day
   before the exam. If there are 3+ days left, the last day before
   the exam is kept free for review. The plan is recalculated every
   time, so a missed day is automatically re-planned. */
function getExamStatus(exam) {
  const daysLeft = diffDays(todayStr(), exam.date);
  const allDone = exam.chapters.every((c) => c.done);
  if (daysLeft < 0) return "past";
  if (allDone) return "cleared";
  return "active";
}

function planExam(exam) {
  const plan = {}; // chapterId -> date
  const today = todayStr();
  const daysLeft = diffDays(today, exam.date);
  if (daysLeft < 0) return plan;

  // Chapters finished TODAY still count toward today's load.
  // Without this, finishing a quest would pull tomorrow's chapter into today.
  const doneToday = exam.chapters.filter((c) => c.done && c.doneDate === today);
  const pending = exam.chapters.filter((c) => !c.done);
  const queue = [...doneToday, ...pending];
  const studyDays = daysLeft >= 3 ? daysLeft - 1 : Math.max(daysLeft, 1);

  queue.forEach((chapter, i) => {
    const offset = Math.floor((i * studyDays) / queue.length);
    if (!chapter.done) plan[chapter.id] = addDays(today, offset);
  });
  return plan;
}

// All quests planned for today, across every active exam
function getTodayQuests(state) {
  const today = todayStr();
  const quests = [];
  state.exams.forEach((exam) => {
    if (getExamStatus(exam) === "past") return;
    const plan = planExam(exam);
    exam.chapters.forEach((ch) => {
      const plannedToday = plan[ch.id] === today;
      const doneToday = ch.done && ch.doneDate === today;
      if (plannedToday || doneToday) quests.push({ exam, chapter: ch });
    });
  });
  return quests;
}

/* ---------- Actions that change the state ---------- */

// Add (or remove) XP and report whether the pet evolved
function addXP(state, amount) {
  const before = getStage(state.pet.xp);
  state.pet.xp = Math.max(0, state.pet.xp + amount);
  const after = getStage(state.pet.xp);
  return { evolved: after.min > before.min, stage: after };
}

function markStudied(state) {
  const today = todayStr();
  if (!state.studyDays.includes(today)) state.studyDays.push(today);
}

// Check or uncheck a chapter. Returns the events to show to the user.
function toggleChapter(state, examId, chapterId) {
  const exam = state.exams.find((e) => e.id === examId);
  if (!exam) return null;
  const chapter = exam.chapters.find((c) => c.id === chapterId);
  if (!chapter) return null;

  const events = { xp: 0, evolved: false, bonus: false, stage: null };

  if (!chapter.done) {
    chapter.done = true;
    chapter.doneDate = todayStr();
    markStudied(state);
    const r = addXP(state, XP_RULES.chapter);
    events.xp += XP_RULES.chapter;
    events.evolved = r.evolved;
    events.stage = r.stage;

    // Daily-clear bonus: every quest for today is done (given once per day)
    const quests = getTodayQuests(state);
    const today = todayStr();
    if (quests.length > 0 && quests.every((q) => q.chapter.done) && !state.bonusDays.includes(today)) {
      state.bonusDays.push(today);
      const b = addXP(state, XP_RULES.dailyClear);
      events.xp += XP_RULES.dailyClear;
      events.bonus = true;
      events.evolved = events.evolved || b.evolved;
      events.stage = b.stage;
    }
  } else {
    // Undo: take the XP back so checking/unchecking can't farm XP
    chapter.done = false;
    chapter.doneDate = null;
    addXP(state, -XP_RULES.chapter);
    events.xp -= XP_RULES.chapter;
  }

  saveState(state);
  return events;
}

function addExam(state, subject, date, chapterNames) {
  const exam = {
    id: makeId(),
    subject,
    date,
    chapters: chapterNames.map((name) => ({ id: makeId(), name, done: false, doneDate: null }))
  };
  state.exams.push(exam);
  saveState(state);
  return exam;
}

function deleteExam(state, examId) {
  state.exams = state.exams.filter((e) => e.id !== examId);
  saveState(state);
}

function finishFocus(state, minutes, xpAmount) {
  state.focusMinutes += minutes;
  state.sessions += 1;
  markStudied(state);
  const r = addXP(state, xpAmount);
  saveState(state);
  return r;
}

// Example exams so a first-time visitor can try the planner right away
function loadSampleExams(state) {
  const today = todayStr();
  addExam(state, "Organic Chemistry", addDays(today, 6),
    ["Alkenes", "Alkynes", "Stereochemistry", "SN1 / SN2", "E1 / E2", "Alcohols"]);
  addExam(state, "Crystal Structures", addDays(today, 10),
    ["Unit cells", "Miller indices", "Point defects", "Dislocations", "Diffusion"]);
  addExam(state, "AI Programming", addDays(today, 3),
    ["Tensors", "Training loop", "CNN basics"]);
}
