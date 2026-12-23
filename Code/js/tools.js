(() => {
  "use strict";

  const S = globalThis.GuitarStudio;
  const M = S.music;
  const $ = id => document.getElementById(id);
  const tunerKey = "esguitar.tuner.v1";
  const tunerSettings = S.store.read(tunerKey, { reference: 440 }, value =>
    value &&
    Number.isInteger(value.reference) && value.reference >= 430 && value.reference <= 450);
  let microphone = null;
  let source = null;
  let analyser = null;
  let frame;
  let requestId = 0;
  let listening = false;
  let pitchHistory = [];
  let lastPitch = 0;

  function tunerStatus(text) {
    if ($("tunerStatus").textContent !== text) $("tunerStatus").textContent = text;
  }

  function stopTuner(message = "Microphone stopped. Reference tones are still available.") {
    requestId++;
    listening = false;
    cancelAnimationFrame(frame);
    source?.disconnect();
    analyser?.disconnect();
    microphone?.getTracks().forEach(track => track.stop());
    microphone = null;
    source = null;
    analyser = null;
    pitchHistory = [];
    $("tunerStart").disabled = false;
    $("tunerStop").disabled = true;
    tunerStatus(message);
  }

  function renderTuner() {
    const tuning = S.tuning;
    const target = $("tunerTarget").value || "auto";
    S.options($("tunerTarget"), [{ value: "auto", label: "Chromatic / auto" },
    ...tuning.midi.map((midi, index) => ({ value: index, label: `String ${index + 1}: ${M.midiName(midi)}` }))], target);
    $("referenceTones").replaceChildren(...[...tuning.midi].reverse().map((midi, index) => {
      const button = S.element("button", M.midiName(midi));
      button.type = "button";
      button.setAttribute("aria-label", `Play reference string ${6 - index}, ${M.midiName(midi)}`);
      S.listen(button, "click", () => {
        const reference = S.number($("tunerReference"), "A4 reference", 430, 450);
        tunerSettings.reference = reference;
        S.store.write(tunerKey, { reference });
        return S.audio.playNotes([midi], { reference, duration: 1.8, group: "reference" });
      });
      return button;
    }));
    pitchHistory = [];
    $("tunerNote").textContent = "--";
    $("tunerHz").textContent = "Pluck one string";
    $("tunerNeedle").style.left = "50%";
  }

  $("tunerReference").value = tunerSettings.reference;
  S.listen(window, "studio:tuningchange", () => {
    S.audio.stop("reference");
    renderTuner();
  });
  S.listen($("tunerReference"), "change", () => {
    tunerSettings.reference = S.number($("tunerReference"), "A4 reference", 430, 450);
    S.store.write(tunerKey, { reference: tunerSettings.reference });
    pitchHistory = [];
  });
  S.listen($("tunerTarget"), "change", () => { pitchHistory = []; });
  S.listen($("tunerStop"), "click", () => stopTuner());
  S.listen($("tunerStart"), "click", async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone tuning needs a secure context and a supported browser. Try HTTPS or localhost, or use reference tones.");
    }
    const reference = S.number($("tunerReference"), "A4 reference", 430, 450);
    const token = ++requestId;
    $("tunerStart").disabled = true;
    $("tunerStop").disabled = false;
    tunerStatus("Waiting for microphone permission...");
    try {
      const audio = await S.audio.ensure();
      if (token !== requestId) return;
      if (S.page !== "tools" || document.hidden) {
        stopTuner("Microphone request canceled because this section is not active.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      if (token !== requestId || S.page !== "tools" || document.hidden) {
        stream.getTracks().forEach(track => track.stop());
        if (token === requestId) stopTuner("Microphone stopped because this section is not active.");
        return;
      }
      microphone = stream;
      source = audio.createMediaStreamSource(stream);
      analyser = audio.createAnalyser();
      analyser.fftSize = 4096;
      source.connect(analyser);
      stream.getTracks().forEach(track => track.addEventListener("ended", () => stopTuner("Microphone disconnected. Connect it and try again.")));
      listening = true;
      lastPitch = performance.now();
      const buffer = new Float32Array(analyser.fftSize);
      let lastFrame = 0;
      function read(time) {
        if (!listening) return;
        if (audio.state !== "running") { stopTuner("Audio was interrupted. Enable the microphone again to resume."); return; }
        if (time - lastFrame >= 80) {
          lastFrame = time;
          try {
            analyser.getFloatTimeDomainData(buffer);
            const detected = S.audio.detectPitch(buffer, audio.sampleRate);
            if (detected) {
              if (pitchHistory.length && Math.abs(1200 * Math.log2(detected.frequency / pitchHistory[pitchHistory.length - 1])) > 100) pitchHistory = [];
              pitchHistory.push(detected.frequency);
              pitchHistory = pitchHistory.slice(-5);
              const sorted = [...pitchHistory].sort((a, b) => a - b);
              const frequency = sorted[Math.floor(sorted.length / 2)];
              const calibration = tunerSettings.reference;
              const pitch = M.pitchFromFrequency(frequency, calibration);
              const tuning = S.tuning;
              const target = $("tunerTarget").value === "auto" ? pitch.midi : tuning.midi[Number($("tunerTarget").value)];
              const cents = 1200 * Math.log2(frequency / M.frequency(target, calibration));
              $("tunerNote").textContent = M.midiName(target);
              $("tunerHz").textContent = `${frequency.toFixed(1)} Hz / ${cents >= 0 ? "+" : ""}${Math.round(cents)} cents`;
              $("tunerNeedle").style.left = `${50 + Math.max(-50, Math.min(50, cents)) * 0.9}%`;
              tunerStatus(Math.abs(cents) <= 5 ? "In tune. Let the note settle." : cents < 0 ? "A little flat. Tune up slowly." : "A little sharp. Tune down slowly.");
              lastPitch = time;
            } else if (time - lastPitch > 1500) {
              $("tunerNote").textContent = "--";
              $("tunerHz").textContent = "Pluck one string";
              $("tunerNeedle").style.left = "50%";
              tunerStatus("Waiting for a clear note. Let other strings stay quiet.");
            }
          } catch (error) {
            stopTuner("Pitch analysis stopped because of an error.");
            S.report(error);
            return;
          }
        }
        frame = requestAnimationFrame(read);
      }
      tunerStatus("Listening. Pluck one string and let it ring.");
      frame = requestAnimationFrame(read);
    } catch (error) {
      if (token !== requestId) return;
      const messages = {
        NotAllowedError: "Microphone permission was denied. Allow access for this site, or use reference tones.",
        NotFoundError: "No microphone was found. Connect one, or use reference tones.",
        NotReadableError: "The microphone is in use or could not be opened. Close other recording apps and try again."
      };
      const message = messages[error.name] || `Could not start the tuner: ${error.message}`;
      stopTuner(message);
      throw new Error(message, { cause: error });
    } finally {
      if (!listening && token === requestId) $("tunerStart").disabled = false;
    }
  });

  S.roots($("transposeFrom"), 0);
  S.roots($("transposeTo"), 2);
  function clearTranspose() {
    $("transposeResult").textContent = "";
    $("capoResult").textContent = "";
    $("copyTranspose").disabled = true;
    $("copyCapo").disabled = true;
  }
  function transpose() {
    clearTranspose();
    const capo = S.number($("capoFret"), "Capo fret", 0, 12);
    const shift = Number($("transposeTo").value) - Number($("transposeFrom").value);
    const result = M.transpose($("transposeText").value, shift, $("transposeFlats").checked);
    $("transposeResult").textContent = result;
    $("capoResult").textContent = M.transpose(result, -capo, $("transposeFlats").checked);
    $("copyTranspose").disabled = false;
    $("copyCapo").disabled = false;
  }
  function liveTranspose() {
    const capo = $("capoFret").valueAsNumber;
    if (!Number.isInteger(capo) || capo < 0 || capo > 12) {
      clearTranspose();
      return;
    }
    try {
      const shift = Number($("transposeTo").value) - Number($("transposeFrom").value);
      const result = M.transpose($("transposeText").value, shift, $("transposeFlats").checked);
      $("transposeResult").textContent = result;
      $("capoResult").textContent = M.transpose(result, -capo, $("transposeFlats").checked);
      $("copyTranspose").disabled = false;
      $("copyCapo").disabled = false;
    } catch {
      clearTranspose();
    }
  }
  S.listen($("transposeRun"), "click", transpose);
  for (const id of ["transposeText", "capoFret"]) S.listen($(id), "input", liveTranspose);
  for (const id of ["transposeFrom", "transposeTo", "transposeFlats"]) S.listen($(id), "change", liveTranspose);
  S.listen($("copyTranspose"), "click", async () => {
    if (!$("transposeResult").textContent) throw new Error("Transpose a progression before copying.");
    if (!navigator.clipboard) throw new Error("Clipboard access is unavailable here. Select the result and copy it manually.");
    await navigator.clipboard.writeText($("transposeResult").textContent);
    S.notify("Sounding chords copied.");
  });
  S.listen($("copyCapo"), "click", async () => {
    if (!$("capoResult").textContent) throw new Error("Transpose a progression before copying capo shapes.");
    if (!navigator.clipboard) throw new Error("Clipboard access is unavailable here. Select the result and copy it manually.");
    await navigator.clipboard.writeText($("capoResult").textContent);
    S.notify("Capo shapes copied.");
  });

  let circleBase = 0;
  function circleRoot() { return M.mod(circleBase + ($("circleMode").value === "minor" ? 9 : 0)); }
  function renderCircle(focus = false) {
    const minor = $("circleMode").value === "minor";
    const tonic = circleRoot();
    const circle = $("fifthsCircle");
    circle.replaceChildren(...M.circle.map((pitch, index) => {
      const root = M.mod(pitch + (minor ? 9 : 0));
      const button = S.element("button", M.noteName(root) + (minor ? "m" : ""), "circle-key");
      button.type = "button";
      button.dataset.base = String(pitch);
      button.style.left = `${50 + 43 * Math.sin(index * Math.PI / 6)}%`;
      button.style.top = `${50 - 43 * Math.cos(index * Math.PI / 6)}%`;
      button.setAttribute("aria-label", `Explore ${M.noteName(root)} ${minor ? "minor" : "major"}`);
      S.pressed(button, pitch === circleBase);
      S.listen(button, "click", () => { circleBase = pitch; renderCircle(true); });
      return button;
    }));
    const center = S.element("div", M.noteName(tonic) + (minor ? "m" : ""), "circle-center");
    center.append(S.element("small", minor ? "MINOR" : "MAJOR"));
    circle.append(center);
    $("circleSummary").textContent = `${M.noteName(tonic)} ${minor ? "minor" : "major"} / relative ${minor ? "major" : "minor"}: ${M.noteName(minor ? circleBase : M.mod(circleBase + 9))}${minor ? "" : "m"}. Click a chord to see its shapes.`;
    $("diatonicChords").replaceChildren(...M.diatonic(tonic, minor ? "minor" : "major").map(chord => {
      const button = S.element("button", chord.name, "note-token");
      button.type = "button";
      button.append(S.element("small", chord.roman));
      S.listen(button, "click", () => S.chords.show(chord.root, chord.quality));
      return button;
    }));
    if (focus) circle.querySelector(`[data-base="${circleBase}"]`).focus({ preventScroll: true });
  }
  S.listen($("circleMode"), "change", () => renderCircle());
  S.listen($("circleExplore"), "click", () => S.explore(circleRoot(), "scale", $("circleMode").value === "major" ? "major" : "naturalMinor"));

  let finder = new Set();
  function renderFinder() {
    $("finderNotes").replaceChildren(...M.names.map((name, pitch) => {
      const button = S.element("button", name);
      button.type = "button";
      button.dataset.note = String(pitch);
      S.pressed(button, finder.has(pitch));
      S.listen(button, "click", () => {
        if (finder.has(pitch)) finder.delete(pitch);
        else finder.add(pitch);
        S.pressed(button, finder.has(pitch));
        $("chordMatches").replaceChildren(S.element("p", "Notes changed. Find matching chords again."));
      });
      return button;
    }));
  }
  function renderMatches() {
    $("chordMatches").replaceChildren();
    const matches = M.findChords([...finder], $("finderExtensions").checked);
    if (!matches.length) {
      $("chordMatches").append(S.element("p", "No matching chord in this library. Try additional-tone matches, or check your selected notes."));
      return;
    }
    for (const chord of matches) {
      const button = S.element("button", chord.name + (chord.extra ? ` (+${chord.extra} tone${chord.extra === 1 ? "" : "s"})` : ""));
      button.type = "button";
      S.listen(button, "click", () => S.chords.show(chord.root, chord.quality));
      $("chordMatches").append(button);
    }
  }
  S.listen($("findChords"), "click", renderMatches);
  S.listen($("finderExtensions"), "change", () => {
    $("chordMatches").replaceChildren(S.element("p", "Matching options changed. Find chords again."));
  });

  const progressionKey = "esguitar.progression.v1";
  let progression = S.store.read(progressionKey, {
    root: 0, mode: "major", preset: "pop", tempo: 80, loop: true,
    slots: [0, 4, 5, 3].map(index => M.diatonic(0)[index])
  }, value => value && Number.isInteger(value.root) && value.root >= 0 && value.root <= 11 &&
    ["major", "minor"].includes(value.mode) && ["pop", "jazz", "blues"].includes(value.preset) &&
    Number.isInteger(value.tempo) && value.tempo >= 40 && value.tempo <= 240 &&
    typeof value.loop === "boolean" && Array.isArray(value.slots) && value.slots.length > 0 &&
    value.slots.every(chord => chord && Number.isInteger(chord.root) && chord.root >= 0 && chord.root <= 11 &&
      M.chords.some(item => item.id === chord.quality)));
  let progressionPlaying = false;
  let progressionScheduler;
  let progressionFinish;
  let progressionIndex = 0;
  let nextChord = 0;
  let progressionRequest = 0;
  let progressionDirty = false;
  let previousProgression = null;
  const progressionFlashes = new Set();

  function stopProgression(message = "Progression stopped.") {
    progressionRequest++;
    progressionPlaying = false;
    clearInterval(progressionScheduler);
    clearTimeout(progressionFinish);
    for (const timeout of progressionFlashes) clearTimeout(timeout);
    progressionFlashes.clear();
    S.audio.stop("progression");
    $("progressionPlay").textContent = "Play progression";
    $("progressionPlay").disabled = false;
    $("progressionStatus").textContent = message;
    $("progressionSlots").querySelectorAll(".playing").forEach(card => card.classList.remove("playing"));
  }

  function chordPool() {
    const pool = M.diatonic(progression.root, progression.mode);
    for (const step of [0, 5, 7]) {
      for (const quality of ["dom7", "min7"]) {
        const chord = M.definition(M.chords, quality);
        pool.push({ root: M.mod(progression.root + step), quality, name: M.noteName(progression.root + step) + chord.symbol, roman: "Color chord" });
      }
    }
    return pool;
  }
  function saveProgression() { S.store.write(progressionKey, progression); }
  function renderProgression() {
    $("progressionSlots").replaceChildren(...progression.slots.map((chord, index) => {
      const card = S.element("div", undefined, "progression-slot");
      const head = S.element("div", undefined, "slot-head");
      const selectId = `progressionSlot${index + 1}`;
      const label = S.element("label", `CHORD ${String(index + 1).padStart(2, "0")}`);
      label.htmlFor = selectId;
      const remove = S.element("button", "x", "slot-remove");
      remove.type = "button";
      remove.disabled = progression.slots.length === 1;
      remove.setAttribute("aria-label", `Remove progression chord ${index + 1}`);
      S.listen(remove, "click", () => {
        if (progressionPlaying) stopProgression("Progression edited. Start again to hear it.");
        progressionDirty = true;
        progression.slots.splice(index, 1);
        renderProgression();
      });
      head.append(label, remove);
      const select = document.createElement("select");
      select.id = selectId;
      const pool = chordPool();
      if (!pool.some(item => item.root === chord.root && item.quality === chord.quality)) {
        pool.push({ ...chord, name: M.noteName(chord.root) + M.definition(M.chords, chord.quality).symbol, roman: "Custom" });
      }
      S.options(select, pool.map(item => ({ value: `${item.root}:${item.quality}`, label: `${item.roman} / ${item.name}` })), `${chord.root}:${chord.quality}`);
      S.listen(select, "change", () => {
        if (progressionPlaying) stopProgression("Progression edited. Start again to hear it.");
        progressionDirty = true;
        const [root, quality] = select.value.split(":");
        progression.slots[index] = { root: Number(root), quality };
        saveProgression();
      });
      card.append(head, select);
      return card;
    }));
    saveProgression();
  }
  function presetProgression(previousMode = progression.mode, previousPreset = progression.preset) {
    if (progressionDirty) {
      previousProgression = {
        mode: previousMode,
        preset: previousPreset,
        slots: structuredClone(progression.slots)
      };
      $("undoProgression").hidden = false;
    }
    stopProgression(progressionDirty
      ? "Preset loaded. Use Undo change to restore your previous chords."
      : "Four beats per chord. Changing mode or starting idea rebuilds the loop; changing key transposes it.");
    const diatonic = M.diatonic(progression.root, progression.mode);
    const pattern = progression.preset === "pop" ? (progression.mode === "major" ? [0, 4, 5, 3] : [0, 5, 2, 6])
      : progression.preset === "jazz" ? [1, 4, 0] : [0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 4];
    progression.slots = pattern.map(index => {
      const chord = diatonic[index];
      if (progression.preset !== "blues") return chord;
      return {
        root: M.mod(progression.root + (index === 3 ? 5 : index === 4 ? 7 : 0)),
        quality: progression.mode === "minor" && index !== 4 ? "min7" : "dom7"
      };
    });
    progressionDirty = false;
    renderProgression();
  }

  S.roots($("progressionRoot"), progression.root);
  $("progressionMode").value = progression.mode;
  $("progressionPreset").value = progression.preset;
  $("progressionTempo").value = progression.tempo;
  $("progressionLoop").checked = progression.loop;
  S.listen($("progressionRoot"), "change", () => {
    stopProgression("Key changed. Your progression has been transposed.");
    const root = Number($("progressionRoot").value);
    const shift = root - progression.root;
    progression.slots = progression.slots.map(chord => ({ ...chord, root: M.mod(chord.root + shift) }));
    progression.root = root;
    renderProgression();
  });
  for (const id of ["progressionMode", "progressionPreset"]) S.listen($(id), "change", () => {
    const previousMode = progression.mode;
    const previousPreset = progression.preset;
    progression.mode = $("progressionMode").value;
    progression.preset = $("progressionPreset").value;
    presetProgression(previousMode, previousPreset);
  });
  S.listen($("progressionTempo"), "change", () => {
    progression.tempo = S.number($("progressionTempo"), "Progression tempo", 40, 240);
    if (progressionPlaying) stopProgression("Tempo changed. Start again to hear it.");
    saveProgression();
  });
  S.listen($("progressionLoop"), "change", () => {
    progression.loop = $("progressionLoop").checked;
    if (progressionPlaying) stopProgression("Loop setting changed. Start again to hear it.");
    saveProgression();
  });
  S.listen($("addProgressionChord"), "click", () => {
    if (progressionPlaying) stopProgression("Progression edited. Start again to hear it.");
    progressionDirty = true;
    progression.slots.push(M.diatonic(progression.root, progression.mode)[0]);
    renderProgression();
  });
  S.listen($("undoProgression"), "click", () => {
    if (!previousProgression) return;
    if (progressionPlaying) stopProgression("Progression restored. Start again to hear it.");
    progression.mode = previousProgression.mode;
    progression.preset = previousProgression.preset;
    progression.slots = structuredClone(previousProgression.slots);
    $("progressionMode").value = progression.mode;
    $("progressionPreset").value = progression.preset;
    previousProgression = null;
    progressionDirty = true;
    $("undoProgression").hidden = true;
    renderProgression();
    S.notify("Previous progression restored.");
  });

  function scheduleProgression() {
    const audio = S.audio.context;
    if (!audio || audio.state !== "running") { stopProgression("Audio was interrupted. Start again to resume."); return; }
    if (nextChord < audio.currentTime - 0.1) nextChord = audio.currentTime + 0.02;
    while (nextChord < audio.currentTime + 0.12) {
      if (!progression.loop && progressionIndex >= progression.slots.length) return;
      const index = progressionIndex % progression.slots.length;
      const chord = progression.slots[index];
      const notes = M.chordMidi(chord.root, M.definition(M.chords, chord.quality).steps);
      notes.forEach((midi, offset) => S.audio.tone(M.frequency(midi), nextChord + offset * 0.035,
        Math.min(1.8, 240 / progression.tempo * 0.85), "progression", 0.7 / Math.sqrt(notes.length)));
      const timeout = setTimeout(() => {
        progressionFlashes.delete(timeout);
        [...$("progressionSlots").children].forEach((card, position) => card.classList.toggle("playing", position === index));
      }, Math.max(0, (nextChord - audio.currentTime) * 1000));
      progressionFlashes.add(timeout);
      nextChord += 240 / progression.tempo;
      progressionIndex++;
      if (!progression.loop && progressionIndex === progression.slots.length) {
        progressionFinish = setTimeout(() => stopProgression("Progression finished."), (nextChord - audio.currentTime) * 1000);
      }
    }
  }
  S.listen($("progressionPlay"), "click", async () => {
    if (progressionPlaying) { stopProgression(); return; }
    progression.tempo = S.number($("progressionTempo"), "Progression tempo", 40, 240);
    const token = ++progressionRequest;
    $("progressionPlay").disabled = true;
    try {
      const audio = await S.audio.ensure();
      if (token !== progressionRequest || S.page !== "tools" || document.hidden) return;
      progressionPlaying = true;
      progressionIndex = 0;
      nextChord = audio.currentTime + 0.04;
      $("progressionPlay").textContent = "Stop progression";
      $("progressionStatus").textContent = "Playing four beats per chord. Leaving this section stops playback.";
      saveProgression();
      scheduleProgression();
      progressionScheduler = setInterval(scheduleProgression, 25);
    } finally {
      if (token === progressionRequest) $("progressionPlay").disabled = false;
    }
  });

  window.addEventListener("studio:pagechange", event => {
    if (event.detail.page !== "tools") {
      S.audio.stop("reference");
      if (listening || microphone || $("tunerStart").disabled) stopTuner();
      if (progressionPlaying || $("progressionPlay").disabled) stopProgression();
    }
  });
  window.addEventListener("studio:stop-audio", () => { stopTuner(); stopProgression(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (listening || $("tunerStart").disabled) stopTuner("Microphone stopped while this tab was hidden.");
      if (progressionPlaying || $("progressionPlay").disabled) stopProgression("Progression paused while this tab was hidden.");
    }
  });
  window.addEventListener("pagehide", () => { stopTuner(); stopProgression(); });
  S.tools = {
    findFromNotes(notes) {
      M.findChords(notes);
      finder = new Set(notes.map(note => M.mod(note)));
      renderFinder();
      renderMatches();
      requestAnimationFrame(() => $("finderNotes").closest(".card").scrollIntoView({ block: "center" }));
    }
  };
  for (const button of document.querySelectorAll("[data-tool-jump]")) {
    S.listen(button, "click", () => {
      const heading = $(button.dataset.toolJump);
      const card = heading.closest(".card") || heading;
      const sidebar = document.querySelector(".sidebar");
      const stickyOffset = sidebar && getComputedStyle(sidebar).position === "sticky"
        ? sidebar.offsetHeight : 0;
      const top = card.getBoundingClientRect().top + window.scrollY - stickyOffset - 16;
      window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
      heading.focus({ preventScroll: true });
    });
  }

  renderTuner();
  transpose();
  renderCircle();
  renderFinder();
  renderProgression();
})();
