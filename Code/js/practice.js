(() => {
  "use strict";

  const S = globalThis.GuitarStudio;
  const $ = id => document.getElementById(id);
  const exercises = [
    { id: "chromatic", name: "Chromatic warm-up", description: "Build relaxed coordination between both hands.", steps: ["Use frets 5-8 on one string, one finger per fret.", "Play one note per beat, alternating down and up strokes.", "Move to the next string without rushing. Stop if you feel pain."], start: 60, target: 90 },
    { id: "chordChanges", name: "Clean chord changes", description: "Give chord changes a rhythm instead of trying to make them fast.", steps: ["Choose two comfortable chords, such as Am and C.", "Strum once every four beats. Prepare the next shape during the space.", "After three clean rounds, try changing every two beats."], start: 60, target: 100 },
    { id: "rhythm", name: "Down-up rhythm", description: "Keep the picking hand moving and make the pulse feel natural.", steps: ["Lightly mute the strings and count 1-and-2-and-3-and-4-and.", "Play down strokes on numbers and up strokes on 'and'.", "Leave out selected strokes while keeping the hand moving."], start: 70, target: 110 },
    { id: "scale", name: "Major-scale sequencing", description: "Know a scale as a sound, not just a pattern.", steps: ["Open C major on the fretboard and find the root.", "Play up and down slowly, naming or singing each note.", "Then play groups of three notes, moving the starting note up one step."], start: 60, target: 100 },
    { id: "picking", name: "Alternate-picking control", description: "Prioritize even volume and a small, comfortable pick movement.", steps: ["Pick one fretted note using alternating down and up strokes.", "Use eighth notes and keep both strokes at the same volume.", "Move between two adjacent strings without changing the pulse."], start: 70, target: 120 }
  ];
  const key = "esguitar.practice.v1";
  let saved = S.store.read(key, { exercise: "chromatic", tempo: 80, targets: {} }, value =>
    value && exercises.some(item => item.id === value.exercise) &&
    Number.isInteger(value.tempo) && value.tempo >= 20 && value.tempo <= 300 &&
    value.targets && typeof value.targets === "object" && !Array.isArray(value.targets) &&
    Object.values(value.targets).every(target => target &&
      [target.start, target.target, target.last].every(number => Number.isInteger(number) && number >= 20 && number <= 300) &&
      target.target >= target.start));
  let tempo = saved.tempo;
  let playing = false;
  let scheduler;
  let nextBeat = 0;
  let tick = 0;
  let metroRequest = 0;
  const flashes = new Set();
  let taps = [];

  function save() { return S.store.write(key, saved); }

  function setTempo(value) {
    if (!Number.isInteger(value) || value < 20 || value > 300) throw new Error("Tempo must be from 20 to 300 BPM.");
    tempo = value;
    saved.tempo = value;
    $("metroBpm").value = value;
    $("metroRange").value = value;
    $("tempoReadout").textContent = value;
    $("tempoDown").disabled = value === 20;
    $("tempoUp").disabled = value === 300;
    save();
  }

  function dots() {
    $("beatDots").replaceChildren(...Array.from({ length: Number($("metroBeats").value) },
      () => S.element("span", undefined, "beat-dot")));
  }

  function stopMetronome(message = "Metronome stopped.") {
    metroRequest++;
    playing = false;
    clearInterval(scheduler);
    for (const timeout of flashes) clearTimeout(timeout);
    flashes.clear();
    S.audio.stop("metronome");
    $("metroStart").textContent = "Start metronome";
    $("metroStart").disabled = false;
    $("metroStatus").textContent = message;
    dots();
  }

  function schedule() {
    const audio = S.audio.context;
    if (!audio || audio.state !== "running") {
      stopMetronome("Audio was interrupted. Press Start to resume.");
      return;
    }
    const beats = Number($("metroBeats").value);
    const subdivision = Number($("metroSubdivision").value);
    if (nextBeat < audio.currentTime - 0.1) nextBeat = audio.currentTime + 0.02;
    while (nextBeat < audio.currentTime + 0.1) {
      const beat = Math.floor(tick / subdivision) % beats;
      const mainBeat = tick % subdivision === 0;
      const accent = beat === 0 && mainBeat && $("metroAccent").checked;
      S.audio.tone(accent ? 1100 : mainBeat ? 750 : 500, nextBeat, 0.035, "metronome", accent ? 1 : mainBeat ? 0.65 : 0.3, true);
      if (mainBeat) {
        const timeout = setTimeout(() => {
          flashes.delete(timeout);
          [...$("beatDots").children].forEach((dot, index) => dot.classList.toggle("current", index === beat));
        }, Math.max(0, (nextBeat - audio.currentTime) * 1000));
        flashes.add(timeout);
      }
      nextBeat += 60 / tempo / subdivision;
      tick++;
    }
  }

  S.listen($("metroStart"), "click", async () => {
    if (playing) { stopMetronome(); return; }
    setTempo(S.number($("metroBpm"), "Tempo", 20, 300));
    const token = ++metroRequest;
    $("metroStart").disabled = true;
    try {
      const audio = await S.audio.ensure();
      if (token !== metroRequest || S.page !== "practice" || document.hidden) return;
      playing = true;
      tick = 0;
      nextBeat = audio.currentTime + 0.04;
      $("metroStart").textContent = "Stop metronome";
      $("metroStatus").textContent = "Playing. Listen to the pulse; keep your hands relaxed.";
      dots();
      schedule();
      scheduler = setInterval(schedule, 25);
    } finally {
      if (token === metroRequest) $("metroStart").disabled = false;
    }
  });
  S.listen($("metroRange"), "input", event => setTempo(Number(event.target.value)));
  S.listen($("metroBpm"), "change", () => setTempo(S.number($("metroBpm"), "Tempo", 20, 300)));
  S.listen($("tempoDown"), "click", () => setTempo(Math.max(20, tempo - 5)));
  S.listen($("tempoUp"), "click", () => setTempo(Math.min(300, tempo + 5)));
  for (const id of ["metroBeats", "metroSubdivision"]) {
    S.listen($(id), "change", () => {
      if (playing) stopMetronome("Pattern changed. Start the metronome to hear it.");
      dots();
    });
  }
  S.listen($("tapTempo"), "click", () => {
    const now = performance.now();
    if (taps.length && now - taps[taps.length - 1] > 3500) taps = [];
    taps.push(now);
    taps = taps.slice(-7);
    if (taps.length < 2) { $("metroStatus").textContent = "Keep tapping a steady pulse."; return; }
    const intervals = taps.slice(1).map((time, index) => time - taps[index]).sort((a, b) => a - b);
    const middle = Math.floor(intervals.length / 2);
    const median = intervals.length % 2 ? intervals[middle] : (intervals[middle - 1] + intervals[middle]) / 2;
    const bpm = Math.round(60000 / median);
    if (bpm < 20 || bpm > 300) { $("metroStatus").textContent = "Tap at a tempo between 20 and 300 BPM."; return; }
    setTempo(bpm);
    $("metroStatus").textContent = `Tapped tempo: ${bpm} BPM.`;
  });

  function showExercise() {
    const exercise = exercises.find(item => item.id === $("exerciseSelect").value);
    saved.exercise = exercise.id;
    $("exerciseDescription").textContent = exercise.description;
    $("exerciseSteps").replaceChildren(...exercise.steps.map(step => S.element("li", step)));
    const target = saved.targets[exercise.id];
    $("startBpm").value = target?.start || exercise.start;
    $("targetBpm").value = target?.target || exercise.target;
    $("practiceProgress").textContent = target
      ? `Saved starting tempo: ${target.start} BPM. Target: ${target.target} BPM. Last saved metronome setting: ${target.last} BPM.`
      : "Set a comfortable starting tempo and a realistic target. Save them for your next session.";
    save();
  }
  S.options($("exerciseSelect"), exercises.map(item => ({ value: item.id, label: item.name })), saved.exercise);
  S.listen($("exerciseSelect"), "change", showExercise);
  S.listen($("applyPracticeTempo"), "click", () => setTempo(S.number($("startBpm"), "Starting tempo", 20, 300)));
  S.listen($("savePracticeTarget"), "click", () => {
    const start = S.number($("startBpm"), "Starting tempo", 20, 300);
    const target = S.number($("targetBpm"), "Target tempo", 20, 300);
    if (target < start) throw new Error("Your target tempo must be at least your starting tempo.");
    const next = { ...saved, targets: { ...saved.targets, [saved.exercise]: { start, target, last: tempo } } };
    if (S.store.write(key, next)) {
      saved = next;
      showExercise();
      S.notify("Practice tempos saved.");
    }
  });
  S.listen($("clearPracticeHistory"), "click", () => {
    if (!sessions.length) return;
    if (!globalThis.confirm("Clear all saved timed practice sessions?")) return;
    sessions = [];
    S.store.write(sessionKey, sessions);
    renderHistory();
    S.notify("Practice history cleared.");
  });

  const timerKey = "esguitar.timer.v1";
  let timer = S.store.read(timerKey, { remaining: 900000, end: null, minutes: 15 }, value =>
    value && Number.isFinite(value.remaining) && value.remaining >= 0 && value.remaining <= 10800000 &&
    Number.isInteger(value.minutes) && value.minutes >= 1 && value.minutes <= 180 &&
    (value.end === null || Number.isFinite(value.end) && value.end > 0));
  $("timerMinutes").value = timer.minutes;

  const sessionKey = "esguitar.sessions.v1";
  let sessions = S.store.read(sessionKey, [], value => Array.isArray(value) && value.every(item =>
    item && typeof item.id === "string" && Number.isFinite(item.completedAt) &&
    typeof item.exercise === "string" && Number.isInteger(item.minutes) &&
    Number.isInteger(item.tempo)));

  function renderHistory() {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const thisWeek = sessions.filter(item => item.completedAt >= weekAgo).length;
    $("practiceHistorySummary").textContent = sessions.length
      ? `${thisWeek} timed session${thisWeek === 1 ? "" : "s"} completed in the last 7 days. Timed sessions are not proof of minutes played.`
      : "Completed timed sessions will appear here.";
    $("practiceHistory").replaceChildren(...sessions.slice(0, 10).map(item => {
      const exercise = exercises.find(entry => entry.id === item.exercise);
      const row = S.element("article", undefined, "practice-history-row");
      const title = S.element("strong", exercise?.name || "Practice session");
      const date = new Date(item.completedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
      const detail = S.element("span", `${item.minutes} min / ${item.tempo} BPM / ${date}`, "small-note");
      row.append(title, detail);
      return row;
    }));
  }

  function timeLeft() { return timer.end === null ? timer.remaining : Math.max(0, timer.end - Date.now()); }
  function updateTimer() {
    const remaining = timeLeft();
    const seconds = Math.ceil(remaining / 1000);
    const display = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
    $("timerDisplay").textContent = display;
    $("timerBadge").hidden = timer.end === null;
    $("timerBadge").textContent = `Practice ${display}`;
    $("timerStart").disabled = timer.end !== null;
    $("timerPause").disabled = timer.end === null;
    $("timerMinutes").disabled = timer.end !== null;
    $("timerStart").textContent = timer.end === null && remaining > 0 && remaining < timer.minutes * 60000 ? "Resume timer" : "Start timer";
    if (timer.end !== null && remaining === 0) {
      timer.end = null;
      timer.remaining = 0;
      S.store.write(timerKey, timer);
      $("timerStatus").textContent = "Session complete. Take a short break and notice one thing you improved.";
      const lastCompletion = sessions[0]?.completedAt || 0;
      if (Date.now() - lastCompletion > 5000) {
        sessions = [{ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, completedAt: Date.now(),
          exercise: saved.exercise, minutes: timer.minutes, tempo } , ...sessions].slice(0, 100);
        S.store.write(sessionKey, sessions);
        renderHistory();
      }
      updateTimer();
    }
  }
  S.listen($("timerStart"), "click", () => {
    if (timer.end !== null) return;
    timer.minutes = S.number($("timerMinutes"), "Session length", 1, 180);
    if (timer.remaining === 0) timer.remaining = timer.minutes * 60000;
    timer.end = Date.now() + timer.remaining;
    S.store.write(timerKey, timer);
    $("timerStatus").textContent = "Session running. You can explore the fretboard while the timer continues.";
    updateTimer();
  });
  S.listen($("timerPause"), "click", () => {
    timer.remaining = timeLeft();
    timer.end = null;
    S.store.write(timerKey, timer);
    $("timerStatus").textContent = "Paused. Resume when you are ready.";
    updateTimer();
  });
  S.listen($("timerReset"), "click", () => {
    timer.minutes = S.number($("timerMinutes"), "Session length", 1, 180);
    timer.remaining = timer.minutes * 60000;
    timer.end = null;
    S.store.write(timerKey, timer);
    $("timerStatus").textContent = "Timer reset.";
    updateTimer();
  });
  S.listen($("timerMinutes"), "change", () => {
    timer.minutes = S.number($("timerMinutes"), "Session length", 1, 180);
    timer.remaining = timer.minutes * 60000;
    S.store.write(timerKey, timer);
    updateTimer();
  });

  window.addEventListener("studio:pagechange", event => {
    if ((playing || $("metroStart").disabled) && event.detail.page !== "practice") stopMetronome("Metronome stopped when you left the practice room.");
  });
  window.addEventListener("studio:stop-audio", () => stopMetronome());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && (playing || $("metroStart").disabled)) stopMetronome("Metronome paused while this tab was hidden. Start again to resume.");
  });
  S.practice = {
    choose(id) {
      if (!exercises.some(item => item.id === id)) throw new Error("That practice exercise does not exist.");
      $("exerciseSelect").value = id;
      showExercise();
      setTempo(Number($("startBpm").value));
      S.navigate("practice");
    },
    setTempo, stop: stopMetronome
  };
  setTempo(tempo);
  dots();
  showExercise();
  renderHistory();
  updateTimer();
  setInterval(updateTimer, 250);
})();
