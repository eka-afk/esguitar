(() => {
  "use strict";

  const S = globalThis.GuitarStudio;
  const M = S.music;
  const root = document.getElementById("harmonyRoot");
  const type = document.getElementById("harmonyType");
  const inversion = document.getElementById("harmonyInversion");
  let kind = "chord";

  function svgNode(tag, attributes = {}, text) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function diagram(shape, chordRoot, name, tuning) {
    const openMidi = [...tuning.midi].reverse();
    const svg = svgNode("svg", { viewBox: "-6 0 236 260", role: "img" });
    svg.append(svgNode("title", {}, `${name}, ${shape.name}. Low ${M.noteName(openMidi[0])} to high ${M.noteName(openMidi[5])} frets: ${shape.frets.map(fret => fret < 0 ? "muted" : fret).join(", ")}.`));
    const positive = shape.frets.filter(fret => fret > 0);
    const start = Math.min(...positive) > 1 ? Math.min(...positive) : 1;
    for (let string = 0;string < 6;string++) {
      svg.append(svgNode("line", { x1: 40 + string * 30, x2: 40 + string * 30, y1: 50, y2: 215, stroke: "currentColor", opacity: 0.4, "stroke-width": 1.8 - string * 0.15 }));
      svg.append(svgNode("text", { x: 40 + string * 30, y: 244, "text-anchor": "middle", fill: "currentColor", "font-size": 11 }, M.noteName(openMidi[string])));
    }
    for (let fret = 0;fret <= 5;fret++) {
      svg.append(svgNode("line", { x1: 40, x2: 190, y1: 50 + fret * 33, y2: 50 + fret * 33, stroke: "currentColor", opacity: fret === 0 && start === 1 ? 0.8 : 0.3, "stroke-width": fret === 0 && start === 1 ? 4 : 1 }));
    }
    if (start > 1) svg.append(svgNode("text", { x: 24, y: 71, "text-anchor": "end", fill: "currentColor", "font-size": 11 }, `${start}fr`));
    const groups = new Map();
    shape.frets.forEach((fret, string) => {
      if (fret <= 0) return;
      const key = `${fret}:${shape.fingers[string]}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(string);
    });
    for (const [key, strings] of groups) {
      if (strings.length < 2) continue;
      const fret = Number(key.split(":")[0]);
      const y = 50 + (fret - start + 0.5) * 33;
      svg.append(svgNode("line", { x1: 40 + strings[0] * 30, x2: 40 + strings[strings.length - 1] * 30, y1: y, y2: y, stroke: "var(--accent)", "stroke-width": 15, "stroke-linecap": "round", opacity: 0.8 }));
    }
    shape.frets.forEach((fret, string) => {
      const x = 40 + string * 30;
      if (fret <= 0) {
        svg.append(svgNode("text", { x, y: 32, "text-anchor": "middle", fill: fret === 0 && M.mod(openMidi[string]) === chordRoot ? "var(--accent)" : "currentColor", "font-size": 13 }, fret < 0 ? "x" : "o"));
      } else {
        const y = 50 + (fret - start + 0.5) * 33;
        const isRoot = M.mod(openMidi[string] + fret) === chordRoot;
        svg.append(svgNode("circle", { cx: x, cy: y, r: 10, fill: isRoot ? "var(--warm)" : "var(--accent)" }));
        svg.append(svgNode("text", { x, y: y + 4, "text-anchor": "middle", fill: "var(--accent-ink)", "font-size": 11, "font-weight": 700 }, shape.fingers[string]));
      }
    });
    return svg;
  }

  function render() {
    S.audio.stop("harmony");
    const list = kind === "chord" ? M.chords : M.scales;
    const selected = M.definition(list, type.value);
    const pitch = Number(root.value);
    const formula = kind === "chord" ? selected.formula.split(" ") :
      selected.steps.map(step => M.degreeLabel(step, selected));
    document.getElementById("harmonyTitle").textContent = kind === "chord"
      ? M.noteName(pitch) + selected.symbol : `${M.noteName(pitch)} ${selected.name}`;
    document.getElementById("harmonyKind").textContent = kind === "chord" ? "CHORD ANATOMY" : "SCALE ANATOMY";
    document.getElementById("harmonyFormula").textContent = formula.join(" ");
    document.getElementById("harmonyUse").textContent = selected.use;
    document.getElementById("harmonyExercise").textContent = kind === "chord"
      ? "Try each shape slowly. Sound one string at a time, then strum. A warm marker identifies a root note."
      : "Start and finish on the root. Sing each note, then play the same notes on the fretboard.";
    document.getElementById("harmonyNotes").replaceChildren(...selected.steps.map((step, index) => {
      let noteLabel = M.keyNoteName(pitch + step, pitch);
      if (kind === "chord" && selected.id === "dim7" && step === 9 && pitch === 0) noteLabel = "Bbb";
      const chip = S.element("span", noteLabel, "note-token");
      if (step === 0) chip.classList.add("root-token");
      chip.append(S.element("small", formula[index]));
      return chip;
    }));
    document.getElementById("inversionField").hidden = kind !== "chord";
    S.options(inversion, selected.steps.map((_, index) => ({
      value: index, label: ["Root position", "First inversion", "Second inversion", "Third inversion"][index]
    })), 0);
    renderDiagrams();
  }

  function renderDiagrams() {
    S.audio.stop("harmony");
    const pitch = Number(root.value);
    const selected = M.definition(kind === "chord" ? M.chords : M.scales, type.value);
    const tuning = S.tuning;
    const midi = [...tuning.midi].reverse();
    const diagrams = document.getElementById("chordDiagrams");
    diagrams.replaceChildren();
    document.getElementById("diagramHelp").hidden = kind !== "chord";
    document.getElementById("diagramHelp").textContent =
      `${tuning.name} tuning, low ${M.noteName(midi[0])} on the left. Numbers are fretting fingers: ` +
      "1 index, 2 middle, 3 ring, 4 little finger. o = open, x = do not play. " +
      "Playback inversions change the audio, not these guitar shapes. Enharmonic notes use " +
      "simple sharp/flat names; degrees retain the chord or scale's interval spelling.";
    if (kind === "chord") {
      const shapes = M.voicings(pitch, selected.id, tuning.id);
      if (!shapes.length) {
        diagrams.append(S.element("p", `No playable shapes are available for this chord in ${tuning.name}. Open it on the fretboard to explore its notes.`, "small-note"));
      }
      for (const shape of shapes) {
        const card = S.element("div", undefined, "card diagram-card");
        card.append(S.element("h3", shape.name), diagram(shape, pitch, M.noteName(pitch) + selected.symbol, tuning));
        if (shape.omitted.length) card.append(S.element("p", "This common voicing omits the fifth.", "small-note"));
        const button = S.element("button", "Hear this shape");
        button.type = "button";
        button.setAttribute("aria-label", `Hear ${M.noteName(pitch) + selected.symbol}, ${shape.name}`);
        S.listen(button, "click", () => {
          return S.audio.playNotes(shape.frets.flatMap((fret, index) => fret < 0 ? [] : [midi[index] + fret]),
            { spacing: 0.045, group: "harmony" });
        });
        card.append(button);
        diagrams.append(card);
      }
    }
  }

  function setKind(next, selected) {
    kind = next;
    const list = kind === "chord" ? M.chords : M.scales;
    document.querySelectorAll("[data-library-kind]").forEach(button => S.pressed(button, button.dataset.libraryKind === kind));
    document.getElementById("harmonyTypeLabel").textContent = kind === "chord" ? "Chord quality" : "Scale or mode";
    document.getElementById("playHarmony").textContent = kind === "chord" ? "Hear chord" : "Hear scale";
    S.options(type, list.map(item => ({ value: item.id, label: item.name })), selected || list[0].id);
    render();
  }

  S.roots(root);
  document.querySelectorAll("[data-library-kind]").forEach(button =>
    S.listen(button, "click", () => setKind(button.dataset.libraryKind)));
  S.listen(root, "change", render);
  S.listen(type, "change", render);
  S.listen(window, "studio:tuningchange", renderDiagrams);
  S.listen(document.getElementById("playHarmony"), "click", () => {
    const pitch = Number(root.value);
    const selected = M.definition(kind === "chord" ? M.chords : M.scales, type.value);
    return S.audio.playNotes(kind === "chord"
      ? M.chordMidi(pitch, selected.steps, Number(inversion.value))
      : [...selected.steps, 12].map(step => 60 + pitch + step),
      { group: "harmony", spacing: kind === "scale" ? 0.32 : 0, duration: kind === "scale" ? 0.32 : 1.2 });
  });
  S.listen(document.getElementById("exploreHarmony"), "click", () => S.explore(Number(root.value), kind, type.value));
  window.addEventListener("studio:pagechange", event => {
    if (event.detail.page !== "chords") S.audio.stop("harmony");
  });
  S.chords = {
    show(pitch, id, nextKind = "chord") {
      if (nextKind !== "chord" && nextKind !== "scale") throw new Error("Choose a chord or scale.");
      M.definition(nextKind === "scale" ? M.scales : M.chords, id);
      root.value = String(M.mod(pitch));
      setKind(nextKind, id);
      S.navigate("chords");
    }
  };
  setKind("chord");
})();
