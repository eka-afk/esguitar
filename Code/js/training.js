(() => {
  "use strict";

  const S = globalThis.GuitarStudio;
  const M = S.music;
  const $ = id => document.getElementById(id);
  const modes = ["interval", "chord", "note", "fret", "rhythm"];
  const emptyStats = Object.fromEntries(modes.map(mode => [mode, { answered: 0, correct: 0, rhythmTotal: 0, misses: {} }]));
  const key = "esguitar.training.v1";
  const stats = S.store.read(key, emptyStats, value => value && modes.every(mode => {
    const item = value[mode];
    return item && [item.answered, item.correct, item.rhythmTotal].every(number => Number.isInteger(number) && number >= 0) &&
      item.correct <= item.answered && item.rhythmTotal <= item.answered * 100;
  }));
  modes.forEach(mode => {
    stats[mode].misses ||= {};
  });
  let question = null;
  let practiceMisses = false;
  let rhythmReady;
  let playbackId = 0;
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const random = count => Math.floor(Math.random() * count);

  function updateScore() {
    const mode = $("trainingMode").value;
    const score = stats[mode];
    $("trainingScore").textContent = mode === "rhythm"
      ? `${score.answered ? Math.round(score.rhythmTotal / score.answered) : 0}% rhythm average / ${score.answered} rounds`
      : `${score.correct} correct / ${score.answered} answered`;
    const misses = Object.entries(score.misses || {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
    $("trainingInstructions").dataset.missSummary = misses.length
      ? `Missed most: ${misses.map(([label, count]) => `${label} (${count})`).join(", ")}`
      : "";
  }

  function stopPlayback() {
    playbackId++;
    clearTimeout(rhythmReady);
    S.audio.stop("training");
    if (question?.mode === "rhythm" && !question.answered) {
      $("rhythmTap").disabled = true;
      $("rhythmCheck").disabled = true;
      $("rhythmTapCount").textContent = "Replay the pattern before tapping it back.";
    }
  }

  function resetTaps() {
    if (!question || question.mode !== "rhythm") throw new Error("Start a rhythm question first.");
    question.taps = [];
    question.answered = false;
    $("rhythmTap").disabled = true;
    $("rhythmCheck").disabled = true;
    $("rhythmReset").disabled = false;
    $("rhythmPatternDisplay").textContent = "";
    $("trainingFeedback").textContent = "";
    $("rhythmTapCount").textContent = "Replay the pattern. Your first tap sets the starting point.";
  }

  async function playQuestion() {
    if (!question) throw new Error("Start a question before replaying.");
    if (question.mode !== "rhythm") {
      return S.audio.playNotes(question.notes, {
        group: "training", spacing: question.mode === "interval" ? 0.7 : 0,
        duration: question.mode === "interval" ? 0.65 : 1
      });
    }
    stopPlayback();
    resetTaps();
    const token = playbackId;
    const activeQuestion = question;
    const audio = await S.audio.ensure();
    if (token !== playbackId || question !== activeQuestion || S.page !== "training" || document.hidden) return;
    const beat = 60 / question.bpm;
    const start = audio.currentTime + 0.05;
    for (let count = 0;count < 4;count++) S.audio.tone(800, start + count * beat, 0.035, "training", 0.6, true);
    for (const position of question.pattern) S.audio.tone(440, start + (4 + position) * beat, 0.09, "training", 0.8, true);
    $("rhythmTapCount").textContent = "Listen: four count-in clicks, then the rhythm. Wait until the pattern ends.";
    rhythmReady = setTimeout(() => {
      if (question?.mode !== "rhythm") return;
      $("rhythmTap").disabled = false;
      $("rhythmCheck").disabled = false;
      $("rhythmTapCount").textContent = `Your turn: ${question.pattern.length} taps. The first tap starts your clock.`;
      $("rhythmTap").focus({ preventScroll: true });
    }, (start - audio.currentTime + (4 + Math.max(...question.pattern)) * beat + 0.25) * 1000);
  }

  function answer(value, button) {
    if (!question || question.answered) return;
    question.answered = true;
    const correct = value === question.answer;
    const score = stats[question.mode];
    score.answered++;
    if (correct) score.correct++;
    if (!correct) {
      const label = question.mode === "interval" ? M.intervals[Number(question.answer)] :
        question.mode === "chord" ? M.chords.find(item => item.id === question.answer)?.name :
        M.names[M.mod(Number(question.answer))];
      if (label) score.misses[label] = (score.misses[label] || 0) + 1;
    }
    S.store.write(key, stats);
    for (const option of $("trainingAnswers").children) {
      option.disabled = true;
      if (option.dataset.answer === question.answer) option.classList.add("answer-correct");
    }
    if (!correct) button.classList.add("answer-wrong");
    $("trainingFeedback").textContent = `${correct ? "That's it." : "Not quite."} ${question.explanation}`;
    $("newQuestion").textContent = "Next question";
    updateScore();
  }

  function finishRhythm() {
    if (!question || question.mode !== "rhythm" || question.answered) return;
    if (question.taps.length !== question.pattern.length) {
      $("trainingFeedback").textContent = `This pattern needs ${question.pattern.length} taps. You have tapped ${question.taps.length}.`;
      return;
    }
    const result = M.scoreRhythm(question.pattern, question.taps, question.bpm);
    question.answered = true;
    stats.rhythm.answered++;
    stats.rhythm.rhythmTotal += result.score;
    S.store.write(key, stats);
    $("rhythmTap").disabled = true;
    $("rhythmCheck").disabled = true;
    $("trainingFeedback").textContent = `${result.score}% timing score. Average timing difference: ${result.averageMs} ms. Try again and listen for the spacing between taps.`;
    $("rhythmPatternDisplay").textContent = `Onsets in beats: ${question.pattern.join(" / ")}`;
    updateScore();
  }

  async function newQuestion() {
    const mode = $("trainingMode").value;
    const rhythmTempo = mode === "rhythm" ? S.number($("rhythmBpm"), "Rhythm tempo", 40, 180) : null;
    stopPlayback();
    const full = $("trainingLevel").value === "all";
    question = { mode, answered: false };
    $("trainingFeedback").textContent = "";
    $("trainingAnswers").replaceChildren();
    $("newQuestion").textContent = "New question";
    let choices = [];
    if (mode === "interval") {
      const missEntries = Object.entries(stats.interval.misses || {}).sort((a, b) => b[1] - a[1]);
      const missedSemitone = practiceMisses ? M.intervals.findIndex(label => label === missEntries[0]?.[0]) : -1;
      const semitones = missedSemitone >= 0 ? missedSemitone :
        pick(full ? Array.from({ length: 13 }, (_, index) => index) : [3, 4, 5, 7, 12]);
      const root = 48 + random(12);
      question.notes = [root, root + semitones];
      question.answer = String(semitones);
      question.explanation = `${M.intervals[semitones]}: ${semitones} semitone${semitones === 1 ? "" : "s"}.`;
      $("trainingPrompt").textContent = "How far apart are these two notes?";
      choices = (full ? Array.from({ length: 13 }, (_, index) => index) : [3, 4, 5, 7, 12])
        .map(value => ({ value: String(value), label: M.intervals[value] }));
    } else if (mode === "chord") {
      const pool = full ? M.chords : M.chords.filter(chord => ["major", "minor", "dim", "aug"].includes(chord.id));
      const missEntry = Object.entries(stats.chord.misses || {}).sort((a, b) => b[1] - a[1])[0];
      const missedChord = practiceMisses ? M.chords.find(chord => chord.name === missEntry?.[0]) : null;
      const chord = missedChord || pick(pool);
      question.notes = M.chordMidi(random(12), chord.steps);
      question.answer = chord.id;
      question.explanation = `${chord.name}, built from ${chord.formula}.`;
      $("trainingPrompt").textContent = "Which chord quality can you hear?";
      choices = pool.map(item => ({ value: item.id, label: item.name }));
    } else {
      const pitch = mode === "note" ? pick(full ? Array.from({ length: 12 }, (_, index) => index) : [0, 2, 4, 5, 7, 9, 11]) : null;
      let midi;
      if (mode === "fret") {
        const tuning = S.tuning;
        const string = random(6);
        const fret = random(full ? 13 : 6);
        midi = tuning.midi[string] + fret;
        $("trainingPrompt").textContent = `String ${string + 1} (${M.midiName(tuning.midi[string])}), fret ${fret}. Which note?`;
      } else if (mode === "note") {
        midi = 60 + pitch;
        $("trainingPrompt").textContent = "Which note is this? Use the A4 reference if you need it.";
      }
      if (mode !== "rhythm") {
        question.notes = [midi];
        question.answer = String(M.mod(midi));
        question.explanation = `The note is ${M.names[M.mod(midi)]}.`;
        choices = (mode === "note" && !full ? [0, 2, 4, 5, 7, 9, 11] : Array.from({ length: 12 }, (_, index) => index))
          .map(value => ({ value: String(value), label: M.names[value] }));
      }
    }
    if (mode === "rhythm") {
      const patterns = full ? [[0, 1, 2, 3], [0, 0.5, 1.5, 2, 3.5], [0, 0.75, 1.5, 2.5, 3.5], [0, 1, 1.5, 2.5, 3]]
        : [[0, 1, 2, 3], [0, 0.5, 1, 2, 3], [0, 1, 2, 2.5, 3]];
      question.pattern = pick(patterns);
      question.bpm = rhythmTempo;
      question.taps = [];
      $("trainingPrompt").textContent = `${question.pattern.length} taps across four beats. Listen, then repeat.`;
      resetTaps();
    } else {
      $("trainingAnswers").replaceChildren(...choices.map(choice => {
        const button = S.element("button", choice.label);
        button.type = "button";
        button.dataset.answer = choice.value;
        S.listen(button, "click", () => answer(choice.value, button));
        return button;
      }));
    }
    $("replayQuestion").disabled = false;
    if (mode !== "fret") await playQuestion();
  }

  function setMode() {
    stopPlayback();
    question = null;
    const mode = $("trainingMode").value;
    $("trainingReference").hidden = mode !== "note";
    $("rhythmTrainer").hidden = mode !== "rhythm";
    $("trainingAnswers").replaceChildren();
    $("trainingFeedback").textContent = "";
    $("rhythmPatternDisplay").textContent = "";
    $("rhythmTap").disabled = true;
    $("rhythmCheck").disabled = true;
    $("rhythmReset").disabled = true;
    $("replayQuestion").disabled = true;
    $("newQuestion").textContent = "New question";
    $("trainingPrompt").textContent = "A better ear starts with one good listen.";
    $("trainingInstructions").textContent = mode === "rhythm"
      ? "Hear four count-in clicks and a four-beat pattern. Tap it back after it ends; the first tap sets your starting point."
      : mode === "fret" ? "Read the string and fret, then choose its note. String 1 is the highest string."
        : mode === "note" ? "Build pitch memory with an A4 reference. Sing the note back before naming it."
          : "Listen, then choose an answer. Intervals are played in ascending order. Replay as often as you need.";
    const misses = Object.entries(stats[mode].misses || {}).sort((a, b) => b[1] - a[1]).slice(0, 3);
    if (misses.length) {
      $("trainingInstructions").textContent += ` Missed most: ${misses.map(([label, count]) => `${label} (${count})`).join(", ")}.`;
    }
    updateScore();
  }

  S.listen($("newQuestion"), "click", newQuestion);
  S.listen($("replayQuestion"), "click", playQuestion);
  S.listen($("trainingMode"), "change", setMode);
  S.listen($("trainingLevel"), "change", setMode);
  S.listen($("practiceMissed"), "click", () => {
    practiceMisses = !practiceMisses;
    S.pressed($("practiceMissed"), practiceMisses);
    S.notify(practiceMisses ? "Missed types will be prioritized." : "Using the normal starter/full set.");
  });
  S.listen($("resetTraining"), "click", () => {
    if (!globalThis.confirm("Reset ear-and-rhythm totals and missed-type history?")) return;
    modes.forEach(mode => { stats[mode] = { answered: 0, correct: 0, rhythmTotal: 0, misses: {} }; });
    S.store.write(key, stats);
    setMode();
    S.notify("Ear-and-rhythm statistics reset.");
  });
  S.listen(window, "studio:tuningchange", () => {
    if ($("trainingMode").value === "fret") setMode();
  });
  S.listen($("trainingReference"), "click", () => S.audio.playNotes([69], { group: "training", duration: 1 }));
  S.listen($("rhythmTap"), "click", () => {
    if (!question || question.mode !== "rhythm" || question.answered) return;
    question.taps.push(performance.now());
    $("rhythmTapCount").textContent = `${question.taps.length} / ${question.pattern.length} taps`;
    if (question.taps.length === question.pattern.length) finishRhythm();
  });
  S.listen($("rhythmCheck"), "click", finishRhythm);
  S.listen($("rhythmReset"), "click", playQuestion);
  S.listen($("rhythmBpm"), "change", () => {
    const bpm = S.number($("rhythmBpm"), "Rhythm tempo", 40, 180);
    if (question?.mode === "rhythm") {
      stopPlayback();
      question.bpm = bpm;
      resetTaps();
    }
  });
  window.addEventListener("studio:pagechange", event => {
    if (event.detail.page !== "training") stopPlayback();
  });
  window.addEventListener("studio:stop-audio", stopPlayback);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopPlayback();
  });
  S.training = {
    show(mode) {
      if (!modes.includes(mode)) throw new Error("That training exercise does not exist.");
      $("trainingMode").value = mode;
      setMode();
      S.navigate("training");
    }
  };
  setMode();
})();
