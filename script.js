/* =========================================================
   Whack-A-Mole — script.js
   Vanilla JS. No frameworks, no build tools, no assets.
   ========================================================= */

(() => {
  "use strict";

  /* ---------------- Configuration ---------------- */
  const GRID_SIZE = 9;            // 3x3 board
  const GAME_DURATION = 30;       // seconds
  const HS_KEY = "whack_high_score";
  const THEME_KEY = "whack_theme";
  const SOUND_KEY = "whack_sound";
  const THEMES = ["default", "candy", "mint"];

  // Per-difficulty tuning: how often a mole spawns and how long it stays up.
  const DIFFICULTY = {
    easy:   { spawnMin: 900, spawnMax: 1400, visibleMin: 1200, visibleMax: 1700, label: "Easy" },
    normal: { spawnMin: 650, spawnMax: 1050, visibleMin: 800,  visibleMax: 1200, label: "Normal" },
    hard:   { spawnMin: 420, spawnMax: 750,  visibleMin: 550,  visibleMax: 850,  label: "Hard" },
  };

  // Mole types with spawn weights and point values.
  const MOLE_TYPES = [
    { type: "normal", weight: 78, points: 10 },
    { type: "golden", weight: 10, points: 30 },
    { type: "bomb",   weight: 12, points: -20 },
  ];

  /* ---------------- State ---------------- */
  const state = {
    running: false,
    paused: false,
    difficulty: "normal",
    score: 0,
    timeLeft: GAME_DURATION,
    combo: 1,
    streak: 0,
    bestCombo: 1,
    hits: 0,
    misses: 0,
    soundOn: true,
    theme: "default",
    activeMole: null, // { hole, type, points, id } — only one active at a time
  };

  // Timers/intervals — tracked so they can always be cleared.
  let timerInterval = null;
  let spawnTimeout = null;
  let hideTimeout = null;
  let moleIdCounter = 0;

  /* ---------------- DOM refs ---------------- */
  const el = {};
  function cacheDom() {
    el.board = document.getElementById("board");
    el.score = document.getElementById("score");
    el.timer = document.getElementById("timer");
    el.highScore = document.getElementById("highScore");
    el.combo = document.getElementById("combo");
    el.accuracy = document.getElementById("accuracy");
    el.streak = document.getElementById("streak");
    el.startOverlay = document.getElementById("startOverlay");
    el.pauseOverlay = document.getElementById("pauseOverlay");
    el.overOverlay = document.getElementById("overOverlay");
    el.startBtn = document.getElementById("startBtn");
    el.resumeBtn = document.getElementById("resumeBtn");
    el.quitBtn = document.getElementById("quitBtn");
    el.playAgainBtn = document.getElementById("playAgainBtn");
    el.pauseBtn = document.getElementById("pauseBtn");
    el.restartBtn = document.getElementById("restartBtn");
    el.soundToggle = document.getElementById("soundToggle");
    el.themeToggle = document.getElementById("themeToggle");
    el.diffBtns = Array.from(document.querySelectorAll(".diff-btn"));
    el.finalScore = document.getElementById("finalScore");
    el.statHits = document.getElementById("statHits");
    el.statMisses = document.getElementById("statMisses");
    el.statAccuracy = document.getElementById("statAccuracy");
    el.statCombo = document.getElementById("statCombo");
    el.newBest = document.getElementById("newBest");
    el.overTitle = document.getElementById("overTitle");
  }

  /* ---------------- Safe LocalStorage ---------------- */
  const storage = {
    get(key, fallback) {
      try {
        const v = window.localStorage.getItem(key);
        return v === null ? fallback : v;
      } catch (_) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, value);
      } catch (_) {
        /* storage unavailable (private mode / disabled) — fail silently */
      }
    },
  };

  /* ---------------- Audio (WebAudio, no files) ---------------- */
  let audioCtx = null;
  function getAudioCtx() {
    if (!state.soundOn) return null;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function beep(freq, duration = 0.12, type = "square", gain = 0.08) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  const sfx = {
    hit()   { beep(660, 0.1, "square", 0.09); beep(880, 0.08, "square", 0.06); },
    golden(){ beep(880, 0.09); setTimeout(() => beep(1180, 0.12), 60); setTimeout(() => beep(1480, 0.14), 130); },
    bomb()  { beep(120, 0.28, "sawtooth", 0.12); },
    miss()  { beep(200, 0.14, "triangle", 0.07); },
    over()  { [523, 415, 349, 261].forEach((f, i) => setTimeout(() => beep(f, 0.18, "triangle", 0.09), i * 130)); },
    start() { [392, 523, 659].forEach((f, i) => setTimeout(() => beep(f, 0.12), i * 90)); },
  };

  /* ---------------- Board building ---------------- */
  function buildBoard() {
    el.board.innerHTML = "";
    for (let i = 0; i < GRID_SIZE; i++) {
      const hole = document.createElement("div");
      hole.className = "hole";
      hole.dataset.index = String(i);

      const mole = document.createElement("div");
      mole.className = "mole";
      mole.innerHTML =
        '<div class="face">' +
        '<span class="snout"></span>' +
        '<span class="eye l"></span><span class="eye r"></span>' +
        '<span class="nose"></span>' +
        "</div>";
      hole.appendChild(mole);

      hole.addEventListener("click", () => handleHoleClick(i));
      el.board.appendChild(hole);
    }
  }

  function getHole(index) {
    return el.board.children[index];
  }

  /* ---------------- Utility ---------------- */
  const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

  function weightedMoleType() {
    const total = MOLE_TYPES.reduce((s, m) => s + m.weight, 0);
    let roll = Math.random() * total;
    for (const m of MOLE_TYPES) {
      if (roll < m.weight) return m;
      roll -= m.weight;
    }
    return MOLE_TYPES[0];
  }

  /* ---------------- Core game functions ---------------- */

  function initGame() {
    cacheDom();
    buildBoard();

    // Restore persisted settings.
    state.theme = THEMES.includes(storage.get(THEME_KEY, "default"))
      ? storage.get(THEME_KEY, "default")
      : "default";
    applyTheme(state.theme);

    state.soundOn = storage.get(SOUND_KEY, "1") !== "0";
    updateSoundUI();

    loadHighScore();
    renderStats();
    bindEvents();
  }

  function bindEvents() {
    el.startBtn.addEventListener("click", startGame);
    el.playAgainBtn.addEventListener("click", restartGame);
    el.resumeBtn.addEventListener("click", () => togglePause(false));
    el.quitBtn.addEventListener("click", quitToMenu);
    el.pauseBtn.addEventListener("click", () => togglePause());
    el.restartBtn.addEventListener("click", restartGame);
    el.soundToggle.addEventListener("click", toggleSound);
    el.themeToggle.addEventListener("click", cycleTheme);

    el.diffBtns.forEach((btn) =>
      btn.addEventListener("click", () => setDifficulty(btn.dataset.difficulty))
    );

    // Keyboard: Space toggles pause during play.
    document.addEventListener("keydown", (e) => {
      if (e.code === "Space" && state.running) {
        e.preventDefault();
        togglePause();
      }
    });

    // Pause automatically when the tab is hidden.
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && state.running && !state.paused) togglePause(true);
    });
  }

  function startGame() {
    // Fresh run.
    state.running = true;
    state.paused = false;
    state.score = 0;
    state.timeLeft = GAME_DURATION;
    state.combo = 1;
    state.streak = 0;
    state.bestCombo = 1;
    state.hits = 0;
    state.misses = 0;
    state.activeMole = null;

    hideAllOverlays();
    el.pauseBtn.disabled = false;
    el.pauseBtn.textContent = "Pause";
    renderStats();
    sfx.start();

    gameLoop();      // start the countdown
    scheduleSpawn(); // start spawning
  }

  // gameLoop drives the countdown timer once per second.
  function gameLoop() {
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (state.paused || !state.running) return;
      state.timeLeft--;
      updateTimer();
      if (state.timeLeft <= 0) endGame();
    }, 1000);
  }

  function scheduleSpawn() {
    clearTimeout(spawnTimeout);
    const cfg = DIFFICULTY[state.difficulty];
    const delay = rand(cfg.spawnMin, cfg.spawnMax);
    spawnTimeout = setTimeout(spawnMole, delay);
  }

  function spawnMole() {
    if (!state.running || state.paused) return;

    // Only one active mole at a time — clear the previous slot if any.
    hideMole();

    // Pick a random empty hole.
    const index = rand(0, GRID_SIZE - 1);
    const hole = getHole(index);
    const moleEl = hole.querySelector(".mole");
    const kind = weightedMoleType();

    moleEl.classList.remove("type-normal", "type-golden", "type-bomb", "bonk");
    moleEl.classList.add("type-" + kind.type);
    // Force reflow so the transition plays reliably after class swap.
    void moleEl.offsetWidth;
    moleEl.classList.add("is-up");

    state.activeMole = {
      index,
      type: kind.type,
      points: kind.points,
      id: ++moleIdCounter,
    };

    // Auto-hide after visibility window, then schedule the next spawn.
    const cfg = DIFFICULTY[state.difficulty];
    const visible = rand(cfg.visibleMin, cfg.visibleMax);
    clearTimeout(hideTimeout);
    hideTimeout = setTimeout(() => {
      // Missing a normal/golden mole breaks the combo/streak.
      if (state.activeMole && state.activeMole.type !== "bomb") {
        resetCombo();
      }
      hideMole();
      if (state.running && !state.paused) scheduleSpawn();
    }, visible);
  }

  function hideMole() {
    if (state.activeMole) {
      const moleEl = getHole(state.activeMole.index).querySelector(".mole");
      moleEl.classList.remove("is-up");
      state.activeMole = null;
    }
    clearTimeout(hideTimeout);
  }

  function handleHoleClick(index) {
    // Empty-hole clicks only count while actively playing.
    if (!state.running || state.paused) return;

    const active = state.activeMole;

    // Clicked an empty hole (or a hole that isn't the active mole) → miss.
    if (!active || active.index !== index) {
      registerMiss(index);
      return;
    }

    // Valid hit — consume the mole immediately so it can't be hit twice.
    const moleEl = getHole(index).querySelector(".mole");
    const type = active.type;
    const basePoints = active.points;
    state.activeMole = null;
    clearTimeout(hideTimeout);

    moleEl.classList.add("bonk");
    moleEl.classList.remove("is-up");

    if (type === "bomb") {
      // Bomb penalty — subtract points, break combo, count against accuracy.
      state.misses++;
      applyScore(basePoints, index, "bad");
      resetCombo();
      sfx.bomb();
      shake();
    } else {
      // Good hit — build combo & streak.
      state.hits++;
      state.streak++;
      state.combo = Math.min(state.combo + 1, 8);
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      const gained = Math.round(basePoints * comboMultiplier());
      applyScore(gained, index, "good");
      type === "golden" ? sfx.golden() : sfx.hit();
    }

    // Golden/normal hits shorten downtime; spawn the next mole soon.
    if (state.running && !state.paused) {
      clearTimeout(spawnTimeout);
      spawnTimeout = setTimeout(spawnMole, rand(180, 420));
    }

    renderStats();
  }

  function comboMultiplier() {
    // Combo x1..x8 -> multiplier 1.0 .. 1.7
    return 1 + (state.combo - 1) * 0.1;
  }

  function registerMiss(index) {
    state.misses++;
    resetCombo();
    // Small miss penalty (never below zero).
    applyScore(-5, index, "bad");
    sfx.miss();
    renderStats();
  }

  function resetCombo() {
    state.combo = 1;
    state.streak = 0;
  }

  function applyScore(delta, index, kind) {
    state.score = Math.max(0, state.score + delta);
    spawnPopup(index, (delta >= 0 ? "+" : "") + delta, kind);
    pulse(el.score);
  }

  function spawnPopup(index, text, kind) {
    const hole = getHole(index);
    const popup = document.createElement("span");
    popup.className = "popup " + (kind === "good" ? "good" : "bad");
    popup.textContent = text;
    popup.style.left = "50%";
    popup.style.top = "30%";
    popup.style.transform = "translateX(-50%)";
    hole.appendChild(popup);
    setTimeout(() => popup.remove(), 700);
  }

  /* ---------------- Pause / resume ---------------- */
  function togglePause(forcePause) {
    if (!state.running) return;
    const shouldPause = typeof forcePause === "boolean" ? forcePause : !state.paused;
    if (shouldPause === state.paused) return;

    state.paused = shouldPause;

    if (state.paused) {
      clearTimeout(spawnTimeout);
      clearTimeout(hideTimeout);
      el.pauseBtn.textContent = "Resume";
      el.pauseOverlay.classList.add("is-visible");
    } else {
      el.pauseBtn.textContent = "Pause";
      el.pauseOverlay.classList.remove("is-visible");
      // Resume spawning (timer interval keeps running but no-ops while paused).
      if (!state.activeMole) scheduleSpawn();
      else {
        // Re-arm hide timer for the mole that was up.
        const cfg = DIFFICULTY[state.difficulty];
        hideTimeout = setTimeout(() => {
          if (state.activeMole && state.activeMole.type !== "bomb") resetCombo();
          hideMole();
          if (state.running && !state.paused) scheduleSpawn();
        }, rand(cfg.visibleMin, cfg.visibleMax));
      }
    }
  }

  /* ---------------- End / restart ---------------- */
  function endGame() {
    state.running = false;
    state.paused = false;
    clearAllTimers();
    hideMole();
    el.pauseBtn.disabled = true;

    const isNewBest = saveHighScore();
    loadHighScore();

    // Populate game-over stats.
    el.finalScore.textContent = state.score;
    el.statHits.textContent = state.hits;
    el.statMisses.textContent = state.misses;
    el.statAccuracy.textContent = calculateAccuracy() + "%";
    el.statCombo.textContent = "x" + state.bestCombo;
    el.newBest.hidden = !isNewBest;
    el.overTitle.textContent = isNewBest ? "New Record!" : "Time's Up!";

    el.overOverlay.classList.add("is-visible");
    sfx.over();
  }

  function restartGame() {
    clearAllTimers();
    hideMole();
    // Clear any lingering visual mole classes.
    Array.from(el.board.querySelectorAll(".mole")).forEach((m) => {
      m.classList.remove("is-up", "bonk", "type-normal", "type-golden", "type-bomb");
    });
    hideAllOverlays();
    startGame();
  }

  function quitToMenu() {
    state.running = false;
    state.paused = false;
    clearAllTimers();
    hideMole();
    el.pauseBtn.disabled = true;
    el.pauseBtn.textContent = "Pause";
    // Reset display.
    state.score = 0;
    state.timeLeft = GAME_DURATION;
    state.combo = 1;
    state.streak = 0;
    renderStats();
    hideAllOverlays();
    el.startOverlay.classList.add("is-visible");
  }

  function clearAllTimers() {
    clearInterval(timerInterval);
    clearTimeout(spawnTimeout);
    clearTimeout(hideTimeout);
    timerInterval = spawnTimeout = hideTimeout = null;
  }

  /* ---------------- Score / stats rendering ---------------- */
  function updateScore() {
    el.score.textContent = state.score;
  }

  function updateTimer() {
    el.timer.textContent = state.timeLeft;
    if (state.timeLeft <= 5 && state.timeLeft > 0) pulse(el.timer);
  }

  function calculateAccuracy() {
    const total = state.hits + state.misses;
    if (total === 0) return 100;
    return Math.round((state.hits / total) * 100);
  }

  function renderStats() {
    updateScore();
    updateTimer();
    el.combo.textContent = "x" + state.combo;
    el.accuracy.textContent = calculateAccuracy() + "%";
    el.streak.textContent = state.streak;
  }

  function pulse(node) {
    node.classList.remove("pulse");
    void node.offsetWidth;
    node.classList.add("pulse");
  }

  function shake() {
    el.board.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-8px)" },
        { transform: "translateX(8px)" },
        { transform: "translateX(-4px)" },
        { transform: "translateX(0)" },
      ],
      { duration: 220, easing: "ease-in-out" }
    );
  }

  /* ---------------- High score ---------------- */
  function saveHighScore() {
    const current = parseInt(storage.get(HS_KEY, "0"), 10) || 0;
    if (state.score > current) {
      storage.set(HS_KEY, String(state.score));
      return true;
    }
    return false;
  }

  function loadHighScore() {
    const hs = parseInt(storage.get(HS_KEY, "0"), 10) || 0;
    el.highScore.textContent = hs;
    return hs;
  }

  /* ---------------- Difficulty ---------------- */
  function setDifficulty(level) {
    if (!DIFFICULTY[level]) return;
    state.difficulty = level;
    el.diffBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.difficulty === level));
    // If mid-game, the new rate applies on the next spawn cycle automatically.
  }

  /* ---------------- Sound & theme ---------------- */
  function toggleSound() {
    state.soundOn = !state.soundOn;
    storage.set(SOUND_KEY, state.soundOn ? "1" : "0");
    updateSoundUI();
    if (state.soundOn) beep(660, 0.1);
  }
  function updateSoundUI() {
    el.soundToggle.setAttribute("aria-pressed", String(state.soundOn));
  }

  function cycleTheme() {
    const idx = THEMES.indexOf(state.theme);
    state.theme = THEMES[(idx + 1) % THEMES.length];
    applyTheme(state.theme);
    storage.set(THEME_KEY, state.theme);
  }
  function applyTheme(theme) {
    if (theme === "default") document.body.removeAttribute("data-theme");
    else document.body.setAttribute("data-theme", theme);
  }

  /* ---------------- Overlays ---------------- */
  function hideAllOverlays() {
    el.startOverlay.classList.remove("is-visible");
    el.pauseOverlay.classList.remove("is-visible");
    el.overOverlay.classList.remove("is-visible");
  }

  /* ---------------- Boot ---------------- */
  document.addEventListener("DOMContentLoaded", initGame);
})();
