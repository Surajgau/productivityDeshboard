'use strict';

/* =====================================================================
   PANEL — script.js
   All feature logic lives here, organized by section. Local Storage
   keys are namespaced under "panel:" to avoid collisions.
   ===================================================================== */

/* ---------------------------------------------------------------- */
/* 1. NAVIGATION — dashboard <-> feature views                       */
/* ---------------------------------------------------------------- */

const dashboard = document.getElementById('dashboard');
let activeFeature = null;
let navigating = false; // guards against double-click race conditions

function openFeature(name) {
  if (navigating || activeFeature === name) return;
  const section = document.getElementById('feature-' + name);
  if (!section) return;
  navigating = true;

  dashboard.hidden = true;
  document.querySelectorAll('.feature').forEach(f => { f.hidden = true; });
  section.hidden = false;
  activeFeature = name;

  // Refresh feature content on open, in case data changed elsewhere
  if (name === 'planner') renderPlanner();
  if (name === 'todo') renderTodos();
  if (name === 'goals') renderGoals();

  requestAnimationFrame(() => { navigating = false; });
}

function closeFeature() {
  document.querySelectorAll('.feature').forEach(f => { f.hidden = true; });
  dashboard.hidden = false;
  activeFeature = null;
  updateDashboardSummaries();
}

document.querySelectorAll('.module-card').forEach(card => {
  card.addEventListener('click', () => openFeature(card.dataset.target));
});
document.querySelectorAll('[data-back]').forEach(btn => {
  btn.addEventListener('click', closeFeature);
});

/* ---------------------------------------------------------------- */
/* 2. TODO LIST                                                      */
/* ---------------------------------------------------------------- */

const TODO_KEY = 'panel:todos';
let todos = loadJSON(TODO_KEY, []);

const todoForm = document.getElementById('todoForm');
const todoInput = document.getElementById('todoInput');
const todoListEl = document.getElementById('todoList');
const todoEmpty = document.getElementById('todoEmpty');

todoForm.addEventListener('submit', e => {
  e.preventDefault();
  const text = todoInput.value.trim();
  if (!text) return;
  todos.push({ id: cryptoId(), text, completed: false, important: false });
  todoInput.value = '';
  saveJSON(TODO_KEY, todos);
  renderTodos();
  updateDashboardSummaries();
});

// Event delegation for all task row controls
todoListEl.addEventListener('click', e => {
  const row = e.target.closest('.task-item');
  if (!row) return;
  const id = row.dataset.id;
  const task = todos.find(t => t.id === id);
  if (!task) return;

  if (e.target.closest('.task-check')) task.completed = !task.completed;
  else if (e.target.closest('.star')) task.important = !task.important;
  else if (e.target.closest('.danger')) todos = todos.filter(t => t.id !== id);
  else return;

  saveJSON(TODO_KEY, todos);
  renderTodos();
  updateDashboardSummaries();
});

function renderTodos() {
  todoListEl.innerHTML = '';
  todoEmpty.hidden = todos.length > 0;
  todos.forEach(task => {
    const li = document.createElement('li');
    li.className = 'task-item' + (task.completed ? ' completed' : '') + (task.important ? ' important' : '');
    li.dataset.id = task.id;
    li.innerHTML = `
      <button class="task-check" aria-label="Toggle complete">${task.completed ? '✓' : ''}</button>
      <span class="task-text">${escapeHTML(task.text)}</span>
      <button class="icon-btn star${task.important ? ' active' : ''}" aria-label="Mark important">★</button>
      <button class="icon-btn danger" aria-label="Delete task">✕</button>
    `;
    todoListEl.appendChild(li);
  });
}

/* ---------------------------------------------------------------- */
/* 3. DAILY PLANNER                                                   */
/* ---------------------------------------------------------------- */

const PLANNER_KEY = 'panel:planner';
let plannerData = loadJSON(PLANNER_KEY, {}); // { "6": "text", "7": "text", ... }
const plannerListEl = document.getElementById('plannerList');

function renderPlanner() {
  plannerListEl.innerHTML = '';
  const currentHour = new Date().getHours();
  for (let hour = 6; hour <= 22; hour++) {
    const row = document.createElement('div');
    row.className = 'planner-slot' + (hour === currentHour ? ' current' : '');
    const label = formatHourLabel(hour);
    row.innerHTML = `
      <span class="planner-slot-time">${label}</span>
      <input type="text" maxlength="120" placeholder="Nothing planned"
             data-hour="${hour}" value="${escapeAttr(plannerData[hour] || '')}">
    `;
    plannerListEl.appendChild(row);
  }
}

// Save on input, debounced slightly so we're not hitting storage every keystroke
let plannerSaveTimer = null;
plannerListEl.addEventListener('input', e => {
  const input = e.target;
  if (input.tagName !== 'INPUT') return;
  const hour = input.dataset.hour;
  clearTimeout(plannerSaveTimer);
  plannerSaveTimer = setTimeout(() => {
    const val = input.value.trim();
    if (val) plannerData[hour] = val;
    else delete plannerData[hour];
    saveJSON(PLANNER_KEY, plannerData);
    updateDashboardSummaries();
  }, 300);
});

function formatHourLabel(hour) {
  const period = hour >= 12 ? 'PM' : 'AM';
  const displayHour = ((hour + 11) % 12) + 1;
  return `${displayHour}:00 ${period}`;
}

/* ---------------------------------------------------------------- */
/* 4. DAILY GOALS                                                     */
/* ---------------------------------------------------------------- */

const GOALS_KEY = 'panel:goals';
let goals = loadJSON(GOALS_KEY, []);

const goalForm = document.getElementById('goalForm');
const goalInput = document.getElementById('goalInput');
const goalListEl = document.getElementById('goalList');
const goalEmpty = document.getElementById('goalEmpty');
const goalProgressFill = document.getElementById('goalProgressFill');
const goalProgressLabel = document.getElementById('goalProgressLabel');

goalForm.addEventListener('submit', e => {
  e.preventDefault();
  const text = goalInput.value.trim();
  if (!text) return;
  goals.push({ id: cryptoId(), text, completed: false });
  goalInput.value = '';
  saveJSON(GOALS_KEY, goals);
  renderGoals();
  updateDashboardSummaries();
});

goalListEl.addEventListener('click', e => {
  const row = e.target.closest('.task-item');
  if (!row) return;
  const id = row.dataset.id;
  const goal = goals.find(g => g.id === id);
  if (!goal) return;

  if (e.target.closest('.task-check')) goal.completed = !goal.completed;
  else if (e.target.closest('.danger')) goals = goals.filter(g => g.id !== id);
  else return;

  saveJSON(GOALS_KEY, goals);
  renderGoals();
  updateDashboardSummaries();
});

function renderGoals() {
  goalListEl.innerHTML = '';
  goalEmpty.hidden = goals.length > 0;
  goals.forEach(goal => {
    const li = document.createElement('li');
    li.className = 'task-item' + (goal.completed ? ' completed' : '');
    li.dataset.id = goal.id;
    li.innerHTML = `
      <button class="task-check" aria-label="Toggle complete">${goal.completed ? '✓' : ''}</button>
      <span class="task-text">${escapeHTML(goal.text)}</span>
      <button class="icon-btn danger" aria-label="Delete goal">✕</button>
    `;
    goalListEl.appendChild(li);
  });
  const done = goals.filter(g => g.completed).length;
  const total = goals.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  goalProgressFill.style.width = pct + '%';
  goalProgressLabel.textContent = `${done} of ${total} completed`;
}

/* ---------------------------------------------------------------- */
/* 5. POMODORO / FOCUS TIMER                                          */
/* ---------------------------------------------------------------- */

let timerTotalSeconds = 25 * 60;
let timerRemaining = timerTotalSeconds;
let timerInterval = null;

const timerDisplay = document.getElementById('timerDisplay');
const sessionLabel = document.getElementById('sessionLabel');
const timerStartBtn = document.getElementById('timerStart');
const timerPauseBtn = document.getElementById('timerPause');
const timerResetBtn = document.getElementById('timerReset');
const modeButtons = document.querySelectorAll('.mode-btn');

function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const s = (totalSeconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function renderTimer() {
  timerDisplay.textContent = formatTime(timerRemaining);
}

function tick() {
  timerRemaining--;
  renderTimer();
  if (timerRemaining <= 0) {
    clearInterval(timerInterval);
    timerInterval = null;
    sessionLabel.textContent = 'Session complete';
    try {
      // Gentle audible cue; ignored silently if blocked by autoplay policy
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      osc.frequency.value = 880;
      osc.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch (err) { /* audio not available, fail silently */ }
    alert('Time is up.');
  }
}

timerStartBtn.addEventListener('click', () => {
  if (timerInterval) return; // prevent overlapping intervals
  if (timerRemaining <= 0) timerRemaining = timerTotalSeconds;
  sessionLabel.textContent = 'Work Session';
  timerInterval = setInterval(tick, 1000);
});

timerPauseBtn.addEventListener('click', () => {
  clearInterval(timerInterval);
  timerInterval = null;
});

timerResetBtn.addEventListener('click', () => {
  clearInterval(timerInterval);
  timerInterval = null;
  timerRemaining = timerTotalSeconds;
  renderTimer();
});

modeButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    clearInterval(timerInterval);
    timerInterval = null;
    modeButtons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    timerTotalSeconds = parseInt(btn.dataset.mins, 10) * 60;
    timerRemaining = timerTotalSeconds;
    sessionLabel.textContent = btn.dataset.mins === '25' ? 'Work Session' : 'Break';
    renderTimer();
  });
});

renderTimer();

/* ---------------------------------------------------------------- */
/* 6. MOTIVATION QUOTE                                                */
/* ---------------------------------------------------------------- */

const quoteText = document.getElementById('quoteText');
const quoteAuthor = document.getElementById('quoteAuthor');
const quoteNewBtn = document.getElementById('quoteNewBtn');

const FALLBACK_QUOTES = [
  { text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
  { text: 'Well begun is half done.', author: 'Aristotle' },
  { text: 'Small daily improvements lead to staggering results.', author: 'Robin Sharma' },
  { text: 'Discipline is choosing between what you want now and what you want most.', author: 'Abraham Lincoln' },
  { text: 'Focus on being productive instead of busy.', author: 'Tim Ferriss' }
];

async function fetchQuote() {
  quoteText.textContent = 'Loading a quote…';
  quoteAuthor.textContent = '';
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('https://api.quotable.io/random', { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) throw new Error('Bad response');
    const data = await res.json();
    quoteText.textContent = data.content;
    quoteAuthor.textContent = '— ' + (data.author || 'Unknown');
  } catch (err) {
    // Network/API failure: fall back to a local quote so the UI never breaks
    const pick = FALLBACK_QUOTES[Math.floor(Math.random() * FALLBACK_QUOTES.length)];
    quoteText.textContent = pick.text;
    quoteAuthor.textContent = '— ' + pick.author + ' (offline)';
  }
}

quoteNewBtn.addEventListener('click', fetchQuote);
fetchQuote(); // load once up front

/* ---------------------------------------------------------------- */
/* 7. WEATHER WIDGET (always-visible chip)                            */
/* ---------------------------------------------------------------- */

const weatherIcon = document.getElementById('weatherIcon');
const weatherTemp = document.getElementById('weatherTemp');
const weatherLoc = document.getElementById('weatherLoc');

const WEATHER_CODE_ICON = {
  0: '☀', 1: '🌤', 2: '⛅', 3: '☁',
  45: '🌫', 48: '🌫',
  51: '🌦', 53: '🌦', 55: '🌦',
  61: '🌧', 63: '🌧', 65: '🌧',
  71: '❄', 73: '❄', 75: '❄',
  80: '🌦', 81: '🌧', 82: '🌧',
  95: '⛈', 96: '⛈', 99: '⛈'
};

async function fetchWeather(lat, lon, label) {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&temperature_unit=celsius`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Weather fetch failed');
    const data = await res.json();
    const w = data.current_weather;
    weatherTemp.textContent = Math.round(w.temperature) + '°C';
    weatherIcon.textContent = WEATHER_CODE_ICON[w.weathercode] || '◌';
    weatherLoc.textContent = label;
  } catch (err) {
    weatherLoc.textContent = 'Weather unavailable';
    weatherTemp.textContent = '--°';
    weatherIcon.textContent = '⚠';
  }
}

function initWeather() {
  const DEFAULT_LAT = 30.90, DEFAULT_LON = 75.85, DEFAULT_LABEL = 'Ludhiana'; // sensible default

  if (!navigator.geolocation) {
    fetchWeather(DEFAULT_LAT, DEFAULT_LON, DEFAULT_LABEL);
    return;
  }
  navigator.geolocation.getCurrentPosition(
    pos => fetchWeather(pos.coords.latitude, pos.coords.longitude, 'Your location'),
    () => fetchWeather(DEFAULT_LAT, DEFAULT_LON, DEFAULT_LABEL), // denied/unavailable -> fallback city
    { timeout: 7000 }
  );
}

initWeather();

/* ---------------------------------------------------------------- */
/* 8. DATE & TIME (live clock, header)                                 */
/* ---------------------------------------------------------------- */

const clockTimeEl = document.getElementById('clockTime');
const clockDateEl = document.getElementById('clockDate');
let clockIntervalStarted = false;

function updateClock() {
  const now = new Date();
  clockTimeEl.textContent = now.toLocaleTimeString('en-US', { hour12: false });
  clockDateEl.textContent = now.toLocaleDateString('en-US', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
  });
  updateDynamicBackground(now.getHours());
}

function startClock() {
  if (clockIntervalStarted) return; // avoid overlapping intervals
  clockIntervalStarted = true;
  updateClock();
  setInterval(updateClock, 1000);
}

startClock();

/* ---------------------------------------------------------------- */
/* 9. DYNAMIC BACKGROUND — tied to time of day                        */
/* ---------------------------------------------------------------- */

function updateDynamicBackground(hour) {
  const appEl = document.getElementById('app');
  let phase;
  if (hour >= 5 && hour < 11) phase = 'dawn';
  else if (hour >= 11 && hour < 17) phase = 'day';
  else if (hour >= 17 && hour < 21) phase = 'dusk';
  else phase = 'night';
  if (appEl.dataset.bg !== phase) appEl.dataset.bg = phase;
}

/* ---------------------------------------------------------------- */
/* 10. THEME SWITCH (light/dark)                                      */
/* ---------------------------------------------------------------- */

const themeToggle = document.getElementById('themeToggle');

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('panel-theme', theme);
}

themeToggle.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  applyTheme(current === 'dark' ? 'light' : 'dark');
});

/* ---------------------------------------------------------------- */
/* 11. DASHBOARD SUMMARIES — keep module cards informative            */
/* ---------------------------------------------------------------- */

function updateDashboardSummaries() {
  const todoSummary = document.getElementById('todoSummary');
  const openTodos = todos.filter(t => !t.completed).length;
  todoSummary.textContent = todos.length === 0
    ? 'No tasks yet'
    : `${openTodos} open of ${todos.length}`;

  const plannerSummary = document.getElementById('plannerSummary');
  const plannedCount = Object.keys(plannerData).length;
  plannerSummary.textContent = plannedCount === 0
    ? 'Plan your hours'
    : `${plannedCount} slot${plannedCount === 1 ? '' : 's'} planned`;

  const goalsSummary = document.getElementById('goalsSummary');
  const doneGoals = goals.filter(g => g.completed).length;
  goalsSummary.textContent = `${doneGoals} of ${goals.length} completed`;
}

/* ---------------------------------------------------------------- */
/* 12. UTILITIES                                                       */
/* ---------------------------------------------------------------- */

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error('Could not save to Local Storage:', err);
  }
}

function cryptoId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function escapeAttr(str) {
  return String(str).replace(/"/g, '&quot;');
}

/* ---------------------------------------------------------------- */
/* Initial render                                                     */
/* ---------------------------------------------------------------- */

renderTodos();
renderGoals();
updateDashboardSummaries();
