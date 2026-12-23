
(() => {
  "use strict";

  const Studio = globalThis.GuitarStudio;
  const Music = Studio.music;

  const DEFAULTS = [
    { name: "A", color: "#000000" },
    { name: "A# / Bb", color: "#FFFFFF" },
    { name: "B", color: "#000000" },
    { name: "C", color: "#000000" },
    { name: "C# / Db", color: "#FFFFFF" },
    { name: "D# / Eb", color: "#FFFFFF" },
    { name: "D", color: "#000000" },
    { name: "E", color: "#000000" },
    { name: "F", color: "#000000" },
    { name: "F# / Gb", color: "#FFFFFF" },
    { name: "G", color: "#000000" },
    { name: "G# / Ab", color: "#FFFFFF" }
  ];
  const STORAGE_KEY = "noteColorPicker.v4";

  // Pitch classes with C = 0. Names must match the entries in DEFAULTS.
  const PC_NAMES = Music.names;
  const NOTE_PC = {};
  PC_NAMES.forEach((nm, i) => { NOTE_PC[nm] = i; });

  // Standard tuning, top row (1st string) to bottom row (6th string).
  // w = relative string gauge (px); wire = plain steel or wound brass.
  const STRINGS = [
    { label: "1st", sub: "(High E)", pc: 4, w: 1.5, wire: "steel" },
    { label: "2nd", sub: "(B)", pc: 11, w: 2, wire: "steel" },
    { label: "3rd", sub: "(G)", pc: 7, w: 2.5, wire: "steel" },
    { label: "4th", sub: "(D)", pc: 2, w: 3.5, wire: "steel" },
    { label: "5th", sub: "(A)", pc: 9, w: 5, wire: "brass" },
    { label: "6th", sub: "(Low E)", pc: 4, w: 6.5, wire: "brass" }
  ];
  const FRETS = 24;
  const MARKERS = { 3: 1, 5: 1, 7: 1, 9: 1, 12: 2, 15: 1, 17: 1, 19: 1, 21: 1, 24: 2 };
  const WIRE_COLOR = { steel: "#cfd3db", brass: "#c2984a" };
  const instrumentKey = "esguitar.instrument.v1";
  const instrument = Studio.store.read(instrumentKey, { tuning: "standard", left: false, sound: false },
    value => value && Music.tunings.some(item => item.id === value.tuning) &&
      typeof value.left === "boolean" && typeof value.sound === "boolean");
  let tuning = Music.definition(Music.tunings, instrument.tuning);
  let syncedTuning = tuning.id;
  let soundEnabled = instrument.sound;

  const rowsEl = document.getElementById("rows");
  const board = document.getElementById("board");
  let notes = load();
  let dragIndex = null;
  let boardRotated = false; // rotate the fretboard 90° (vertical, for mobile)
  let fretStart = 0;     // first fret shown (0 = includes the Open column)
  let fretEnd = FRETS;   // last fret shown

  const SETTINGS_KEY = "noteColorPicker.settings.v3";
  const DEFAULT_SETTINGS = { theme: "dark", page: "#111914", board: "#C8A576", active: "#3D422E" };
  let settings = loadSettings();
  let activeColor = settings.active || DEFAULT_SETTINGS.active;

  // Select notes with a touch/pen tap, mouse double-click, or the keyboard.
  let selectMode = true;
  let selectedNotes = new Set();

  function load() {
    return Studio.store.read(STORAGE_KEY, DEFAULTS, validNotes);
  }

  function validNotes(value) {
    return Array.isArray(value) && value.length === 12 &&
      new Set(value.map(note => note?.name)).size === 12 &&
      value.every(note => note && PC_NAMES.includes(note.name) && normalizeHex(note.color));
  }

  function save() {
    return Studio.store.write(STORAGE_KEY, notes);
  }

  function loadSettings() {
    return Studio.store.read(SETTINGS_KEY, DEFAULT_SETTINGS, value => value &&
      ["dark", "light"].includes(value.theme) &&
      [value.page, value.board, value.active].every(color => normalizeHex(color)));
  }

  function saveSettings() {
    return Studio.store.write(SETTINGS_KEY, settings);
  }

  // Small color helpers to derive section colors from the page color.
  function hexToRgb(h) {
    h = h.replace("#", "");
    if (h.length === 3) h = h.split("").map(c => c + c).join("");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgbToHex(r, g, b) {
    const c = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
    return "#" + c(r) + c(g) + c(b);
  }
  function mix(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b);
    return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  function lumaOf(hex) {
    const rgb = hexToRgb(hex);
    return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
  }

  function applySettings() {
    const page = normalizeHex(settings.page) || "#F4F6FB";
    const dark = lumaOf(page) < 0.5;
    const contrast = dark ? "#ffffff" : "#000000";
    const text = dark ? "#f0f2f8" : "#15171f";
    const s = document.documentElement.style;
    s.setProperty("--page", page);
    s.setProperty("--panel", mix(page, "#ffffff", dark ? 0.025 : 0.65));
    s.setProperty("--panel-2", mix(page, "#ffffff", dark ? 0.06 : 0.25));
    s.setProperty("--border", mix(page, contrast, 0.18));
    s.setProperty("--hover", mix(page, contrast, dark ? 0.12 : 0.04));
    s.setProperty("--text", text);
    s.setProperty("--muted", mix(text, page, dark ? 0.45 : 0.36));
    s.setProperty("--btn", dark ? mix(page, "#ffffff", 0.12) : "#ffffff");
    s.setProperty("--btn-hover", dark ? mix(page, "#ffffff", 0.20) : mix(page, "#000000", 0.03));
    s.setProperty("--wood", settings.board);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    const pc = document.getElementById("pageColor");
    const bc = document.getElementById("boardColor");
    const tb = document.getElementById("themeToggle");
    if (pc) pc.value = page;
    if (bc) bc.value = settings.board;
    const ac = document.getElementById("activeColor");
    if (ac) ac.value = activeColor;
    if (tb) {
      const action = dark ? "Switch to light theme" : "Switch to dark theme";
      tb.setAttribute("aria-label", action);
      tb.title = action;
    }
  }

  function normalizeHex(v) {
    if (typeof v !== "string") return null;
    v = v.trim().replace(/^#/, "");
    if (/^[0-9a-fA-F]{6}$/.test(v)) return "#" + v.toUpperCase();
    if (/^[0-9a-fA-F]{3}$/.test(v)) return "#" + v.split("").map(c => c + c).join("").toUpperCase();
    return null;
  }

  function textColorFor(hex) {
    const h = hex.replace("#", "");
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.6 ? "#1a1a1a" : "#ffffff";
  }

  function reorder(from, to) {
    if (from === null || to === null || from === to) return;
    const item = notes.splice(from, 1)[0];
    notes.splice(to, 0, item);
    save();
    render();
  }

  function attachDrag(el, index) {
    el.draggable = true;
    el.addEventListener("dragstart", e => {
      dragIndex = index;
      el.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
    });
    el.addEventListener("dragend", () => {
      el.classList.remove("dragging");
      document.querySelectorAll(".drop-target").forEach(x => x.classList.remove("drop-target"));
    });
    el.addEventListener("dragover", e => { e.preventDefault(); el.classList.add("drop-target"); });
    el.addEventListener("dragleave", () => el.classList.remove("drop-target"));
    el.addEventListener("drop", e => {
      e.preventDefault();
      el.classList.remove("drop-target");
      reorder(dragIndex, index);
    });
  }

  function renderRows() {
    if (!rowsEl) return;
    rowsEl.innerHTML = "";
    notes.forEach((n, i) => {
      const row = document.createElement("div");
      row.className = "row";

      const handle = document.createElement("div");
      handle.className = "handle";
      handle.textContent = "\u283F";
      handle.title = "Drag to reorder";

      const name = document.createElement("div");
      name.className = "note-name";
      name.textContent = n.name;

      const color = document.createElement("input");
      color.type = "color";
      color.value = n.color;
      color.setAttribute("aria-label", `${n.name} note color`);

      const hex = document.createElement("input");
      hex.type = "text";
      hex.className = "hex";
      hex.value = n.color;
      hex.maxLength = 7;
      hex.setAttribute("aria-label", `${n.name} hex color`);

      color.addEventListener("input", () => {
        n.color = color.value.toUpperCase();
        hex.value = n.color;
        save();
        paintColors();
      });
      hex.addEventListener("change", () => {
        const norm = normalizeHex(hex.value);
        if (norm) { n.color = norm; color.value = norm; hex.value = norm; save(); paintColors(); }
        else { hex.value = n.color; Studio.notify("Use a three- or six-digit hex color, such as #84CBB0.", true); }
      });

      const move = document.createElement("div");
      move.className = "move";
      const up = document.createElement("button");
      up.textContent = "\u2191"; up.title = "Move up"; up.disabled = i === 0;
      up.addEventListener("click", () => reorder(i, i - 1));
      const down = document.createElement("button");
      down.textContent = "\u2193"; down.title = "Move down"; down.disabled = i === notes.length - 1;
      down.addEventListener("click", () => reorder(i, i + 1));
      move.appendChild(up);
      move.appendChild(down);

      attachDrag(row, i);

      row.appendChild(handle);
      row.appendChild(name);
      row.appendChild(color);
      row.appendChild(hex);
      row.appendChild(move);
      rowsEl.appendChild(row);
    });
  }

  function el(tag, text) {
    const e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function noteBadge(pc, stringIndex, fret) {
    const name = PC_NAMES[pc];
    const b = document.createElement("button");
    b.type = "button";
    b.className = "note-badge";
    b.dataset.pc = pc;
    b.dataset.stringIndex = String(stringIndex);
    b.dataset.fret = String(fret);
    b.tabIndex = -1;

    // Create unique ID for this specific note position
    const noteId = `s${stringIndex}_f${fret}`;
    b.dataset.noteId = noteId;
    b.setAttribute("aria-label", `${name}, string ${stringIndex + 1}, ${fret === 0 ? "open" : "fret " + fret}`);
    Studio.listen(b, "click", async () => {
      const midi = STRINGS[stringIndex].midi + fret;
      const interval = currentRoot === null ? "" :
        ` | ${Music.intervalName(Music.mod(pc - currentRoot), explorerDefinition())} from ${Music.noteName(currentRoot)}`;
      const tunerSettings = Studio.store.read("esguitar.tuner.v1", { reference: 440 }, value =>
        value && Number.isInteger(value.reference) && value.reference >= 430 && value.reference <= 450);
      document.getElementById("noteInfo").textContent =
        `${Music.midiName(midi)} | string ${stringIndex + 1}, fret ${fret} | ${Music.frequency(midi, tunerSettings.reference).toFixed(1)} Hz${interval}`;
      if (soundEnabled) await Studio.audio.playNotes([midi], { group: "fretboard" });
    });
    b.addEventListener("focus", () => {
      board.querySelectorAll(".note-badge").forEach(note => { note.tabIndex = -1; });
      b.tabIndex = 0;
    });
    b.addEventListener("keydown", event => {
      const directions = {
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0]
      };
      if (!directions[event.key]) return;
      event.preventDefault();
      let row = Number(b.dataset.stringIndex);
      let fret = Number(b.dataset.fret);
      const [rowStep, fretStep] = directions[event.key];
      while (row >= 0 && row < STRINGS.length && fret >= fretStart && fret <= fretEnd) {
        row += rowStep;
        fret += fretStep;
        const target = [...board.querySelectorAll(".note-badge")]
          .find(note => Number(note.dataset.stringIndex) === row && Number(note.dataset.fret) === fret);
        if (target) {
          target.focus();
          return;
        }
        if (rowStep === 0) {
          if (fretStep < 0 && fret < 0) break;
          if (fretStep > 0 && fret > 24) break;
        }
      }
    });
    if (selectMode) {
      let pointerType = "mouse";
      b.setAttribute("aria-pressed", String(selectedNotes.has(noteId)));
      b.addEventListener("pointerup", event => {
        pointerType = event.pointerType;
        if (pointerType === "touch" || pointerType === "pen") toggleSelectNote(noteId);
      });
      b.addEventListener("dblclick", () => {
        if (pointerType !== "touch" && pointerType !== "pen") toggleSelectNote(noteId);
      });
      b.addEventListener("keydown", event => {
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          toggleSelectNote(noteId);
          b.click();
        }
      });
    }

    const inSet = currentSet && currentSet.has(pc);
    // Ring the root note when emphasis is on and this note is the root.
    if (rootEmphasis && currentRoot !== null && pc === currentRoot && inSet) {
      b.classList.add("is-root");
    }

    // Degree labels (R, 2, b3, 5...) when enabled and a root is set.
    if (labelMode === "degrees" && currentRoot !== null && inSet) {
      const s = el("span", Music.degreeLabel(Music.mod(pc - currentRoot), explorerDefinition()));
      s.className = "nat";
      b.appendChild(s);
      return b;
    }

    if (name.indexOf(" / ") >= 0) {
      const parts = name.split(" / ");
      const a = el("span", parts[0]); a.className = "acc";
      const c = el("span", parts[1]); c.className = "acc";
      b.appendChild(a); b.appendChild(c);
    } else {
      const s = el("span", name); s.className = "nat";
      b.appendChild(s);
    }

    return b;
  }

  // The frets to render. The Open (0) column is always shown at its place,
  // even when a custom range starts higher up the neck.
  function fretList() {
    const list = [];
    if (fretStart > 0) list.push(0);
    for (let f = fretStart;f <= fretEnd;f++) list.push(f);
    return list;
  }

  // A row of fret-position marker dots (used above and below the board).
  function markerRow() {
    const tr = el("tr");
    tr.className = "markers";
    tr.appendChild(el("td"));
    fretList().forEach(f => {
      const td = el("td");
      if (MARKERS[f]) {
        for (let d = 0;d < MARKERS[f];d++) {
          const dot = el("div");
          dot.className = "inlay";
          td.appendChild(dot);
        }
      }
      tr.appendChild(td);
    });
    return tr;
  }

  function renderFretboard() {
    board.innerHTML = "";
    document.getElementById("noteInfo").textContent = "Tap or click a note to see its pitch and interval.";
    const table = el("table");
    table.className = "fretboard";
    table.setAttribute("aria-label", `${tuning.name} guitar fretboard, frets ${fretStart} to ${fretEnd}`);

    const thead = el("thead");
    const htr = el("tr");
    htr.appendChild(el("th"));
    fretList().forEach(f => htr.appendChild(el("th", f === 0 ? "Open" : String(f))));
    thead.appendChild(htr);
    thead.appendChild(markerRow());
    table.appendChild(thead);

    const tbody = el("tbody");
    STRINGS.forEach((s, si) => {
      const tr = el("tr");
      tr.style.setProperty("--str-w", s.w + "px");
      tr.style.setProperty("--str-c", WIRE_COLOR[s.wire]);
      const lbl = el("td");
      lbl.className = "str-label";
      lbl.appendChild(document.createTextNode(s.label + " "));
      lbl.appendChild(el("small", s.sub));
      tr.appendChild(lbl);
      fretList().forEach(f => {
        const td = el("td");
        td.className = "fret-cell " + (f === 0 ? "open" : "wood");
        if (f === 1) td.classList.add("nut");
        else if (f > 1) td.classList.add("fret-line");
        const pc = (s.pc + f) % 12;
        if (!currentSet || currentSet.has(pc) || showInactiveNotes) {
          td.appendChild(noteBadge(pc, si, f));
        }
        const m = MARKERS[f];
        const inlayHere = (m === 1 && si === 3) || (m === 2 && (si === 2 || si === 4));
        if (f >= 1 && inlayHere) {
          const dot = el("div");
          dot.className = "fret-inlay";
          td.appendChild(dot);
        }
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);

    const tfoot = el("tfoot");
    tfoot.appendChild(markerRow());
    table.appendChild(tfoot);

    const layout = el("div");
    layout.className = "fretboard-layout";
    layout.appendChild(table);
    board.appendChild(layout);
    const firstNote = board.querySelector(".note-badge");
    if (firstNote) firstNote.tabIndex = 0;
    fitBoard();
  }

  function fitBoard() {
    const layout = board.querySelector(".fretboard-layout");
    const table = layout?.querySelector("table");
    if (!table) return;
    const avail = board.clientWidth;
    if (!avail) return;
    layout.style.width = avail + "px";
    table.style.width = "";
    table.style.minWidth = "";
    const natW = table.offsetWidth;
    const natH = table.offsetHeight;
    if (!natW || !natH) return;

    const navigation = document.querySelector(".sidebar");
    const navigationHeight = navigation && getComputedStyle(navigation).position === "sticky"
      ? navigation.offsetHeight : 0;
    const viewportHeight = window.visualViewport?.height || window.innerHeight;
    const availableHeight = Math.max(1, viewportHeight - navigationHeight - 32);
    const width = boardRotated ? natH : natW;
    const height = boardRotated ? natW : natH;
    const scale = Math.min(1, avail / width, availableHeight / height);
    const visualWidth = width * scale;
    const visualHeight = height * scale;
    const centerOffset = Math.max(0, (avail - visualWidth) / 2);

    table.style.width = natW + "px";
    table.style.minWidth = natW + "px";
    table.style.transformOrigin = "top left";

    if (boardRotated) {
      table.style.transform = "translateX(" + (visualWidth + centerOffset) + "px) rotate(90deg) scale(" + scale + ")";
    } else {
      table.style.transform = "translateX(" + centerOffset + "px) scale(" + scale + ")";
    }

    // Clip to visual bounds instead of scrolling the unrotated table's empty space.
    layout.style.width = avail + "px";
    layout.style.height = visualHeight + "px";
  }

  function paintColors() {
    const map = {};
    notes.forEach(n => { const pc = NOTE_PC[n.name]; if (pc !== undefined) map[pc] = n.color; });
    board.querySelectorAll("[data-pc]").forEach(elm => {
      const pc = Number(elm.dataset.pc);
      let c;
      if (selectMode) {
        // In select mode: selected notes get the active color, others are white
        const noteId = elm.dataset.noteId;
        c = selectedNotes.has(noteId) ? activeColor : "#FFFFFF";
        elm.setAttribute("aria-pressed", String(selectedNotes.has(noteId)));
      } else if (currentSet) {
        c = currentSet.has(pc) ? activeColor : "#FFFFFF";
      } else {
        c = map[pc] || "#CCCCCC";
      }
      elm.style.background = c;
      elm.style.color = textColorFor(c);
    });
  }

  function render() {
    renderRows();
    renderFretboard();
    paintColors();
    renderIntervals();
  }

  // Convert HSL (h 0-360, s/l 0-100) to a #RRGGBB hex string.
  function hslToHex(h, s, l) {
    s /= 100; l /= 100;
    const a = s * Math.min(l, 1 - l);
    const f = n => {
      const k = (n + h / 30) % 12;
      const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(255 * c).toString(16).padStart(2, "0");
    };
    return ("#" + f(0) + f(8) + f(4)).toUpperCase();
  }

  // The set of natural notes.
  const NATURALS = new Set([0, 2, 4, 5, 7, 9, 11]);

  // Each sharp shares the hue of the natural it is derived from (C# -> C, D# -> D, ...).
  const PARENT = { 0: 0, 1: 0, 2: 2, 3: 2, 4: 4, 5: 5, 6: 5, 7: 7, 8: 7, 9: 9, 10: 9, 11: 11 };
  const NAT_ORDER = [0, 7, 2, 9, 4, 11, 5]; // naturals by circle of fifths: C G D A E B F
  const NAT_HUE = {};
  NAT_ORDER.forEach((pc, i) => { NAT_HUE[pc] = Math.round(i * 360 / 7); });

  // Scales and modes, as semitone offsets from the root.
  const SCALES = Music.scales;

  // Chords, as semitone offsets from the root.
  const CHORDS = Music.chords;

  const SHARPS = new Set([1, 3, 6, 8, 10]);

  // Pitch classes currently highlighted (null = highlight system not engaged yet).
  let currentSet = null;
  let currentRoot = null;   // root pitch class when a scale/chord is shown
  let showInactiveNotes = false;
  let labelMode = "names";  // "names" or "degrees"
  let rootEmphasis = false;  // ring the root note when enabled

  // Highlighting is a display state; it must not overwrite saved note colors.
  function paintHighlight() {
    if (!currentSet) return;
    render();
  }

  function setHighlight(set, btn, root, showInactive = false) {
    selectMode = false;
    selectedNotes.clear();
    currentSet = set instanceof Set ? set : new Set(set);
    currentRoot = (root === undefined) ? null : root;
    showInactiveNotes = showInactive;
    paintHighlight();
    setActive(btn);
  }

  // Enter "Select notes" mode - fretboard has no color initially
  function enterSelectMode() {
    clearExplorer();
    selectMode = true;
    currentSet = null;
    currentRoot = null;
    showInactiveNotes = false;
    selectedNotes.clear(); // start with no selected notes
    render();
    setActive(btnSelectNotes);
  }

  // Toggle selection of a specific note position in select mode
  function toggleSelectNote(noteId) {
    if (!selectMode) return;
    if (selectedNotes.has(noteId)) {
      selectedNotes.delete(noteId);
    } else {
      selectedNotes.add(noteId);
    }
    paintColors();
    renderIntervals();
  }

  // Give each natural note its own hue (white text) and each sharp the same
  // hue but a lighter tint (black text). Sharps share their parent's color.
  function applyColorScheme(btn) {
    selectMode = false; // exit select mode when using other modes
    currentSet = null; // disengage the single-color highlight system
    currentRoot = null;
    showInactiveNotes = false;
    notes.forEach(n => {
      const pc = NOTE_PC[n.name];
      if (pc === undefined) return;
      const hue = NAT_HUE[PARENT[pc]];
      // Each sharp shares the exact same color as its parent natural note.
      n.color = hslToHex(hue, 72, 47);
    });
    save();
    render();
    setActive(btn);
  }

  // Pitch classes for a set of semitone steps rooted at rootPc.
  function stepsToSet(rootPc, steps) {
    return new Set(steps.map(s => (rootPc + s) % 12));
  }

  function setActive(btn) {
    document.querySelectorAll("#main-content .colorbtn").forEach(button => Studio.pressed(button, button === btn));
  }

  document.getElementById("btnReset").addEventListener("click", resetAll);

  const btnNatural = document.getElementById("btnNatural");
  const btnSharp = document.getElementById("btnSharp");
  btnNatural.addEventListener("click", () => { clearExplorer(); setHighlight(NATURALS, btnNatural, undefined, true); });
  btnSharp.addEventListener("click", () => { clearExplorer(); setHighlight(SHARPS, btnSharp, undefined, true); });
  const btnColorful = document.getElementById("btnColorful");
  btnColorful.addEventListener("click", () => { clearExplorer(); applyColorScheme(btnColorful); });

  const btnSelectNotes = document.getElementById("btnSelectNotes");
  btnSelectNotes.addEventListener("click", enterSelectMode);

  document.getElementById("activeColor").addEventListener("input", e => {
    activeColor = e.target.value.toUpperCase();
    settings.active = activeColor;
    saveSettings();
    if (currentSet) paintHighlight();
    else paintColors();
  });

  document.getElementById("pageColor").addEventListener("input", e => {
    settings.page = e.target.value.toUpperCase();
    saveSettings();
    applySettings();
  });
  document.getElementById("boardColor").addEventListener("input", e => {
    settings.board = e.target.value.toUpperCase();
    document.documentElement.style.setProperty("--wood", settings.board);
    saveSettings();
  });
  document.getElementById("themeToggle").addEventListener("click", () => {
    const goLight = lumaOf(normalizeHex(settings.page) || "#000000") < 0.5;
    settings.page = goLight ? "#F4F3ED" : DEFAULT_SETTINGS.page;
    settings.theme = goLight ? "light" : "dark";
    saveSettings();
    applySettings();
  });

  const rootSel = document.getElementById("rootNote");
  // Order the root dropdown starting from A (A, A#/Bb, B, C, ...).
  const ROOT_ORDER = [9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8];
  ROOT_ORDER.forEach(i => {
    const opt = document.createElement("option");
    opt.value = i;
    opt.textContent = PC_NAMES[i];
    rootSel.appendChild(opt);
  });

  const explorerType = document.getElementById("explorerType");
  const explorerDef = document.getElementById("explorerDef");
  const btnClearExplorer = document.getElementById("btnClearExplorer");
  const btnLabelNames = document.getElementById("btnLabelNames");
  const btnLabelDegrees = document.getElementById("btnLabelDegrees");
  const btnRootEmph = document.getElementById("btnRootEmph");

  // Populate the scale/chord dropdown based on the selected type.
  function fillExplorerDef() {
    const showDef = explorerType.value === "scale" || explorerType.value === "chord";
    explorerDef.disabled = !showDef;
    if (!showDef) {
      explorerDef.innerHTML = "";
      return;
    }
    const list = explorerType.value === "chord" ? CHORDS : SCALES;
    explorerDef.innerHTML = "";
    list.forEach(item => {
      const opt = document.createElement("option");
      opt.value = item.id;
      opt.textContent = item.name;
      explorerDef.appendChild(opt);
    });
  }
  fillExplorerDef();

  function clearExplorer() {
    explorerType.value = "none";
    fillExplorerDef();
  }

  function explorerDefinition() {
    if (explorerType.value !== "scale" && explorerType.value !== "chord") return undefined;
    return Music.definition(explorerType.value === "scale" ? SCALES : CHORDS, explorerDef.value);
  }

  // Apply the currently selected root + scale/chord to the fretboard.
  function applyExplorer() {
    if (explorerType.value === "none") {
      enterSelectMode();
      return;
    }
    if (explorerType.value === "noteOnly") {
      const root = Number(rootSel.value);
      setHighlight(new Set([root]), null, root, true);
      return;
    }
    const list = explorerType.value === "chord" ? CHORDS : SCALES;
    const def = list.find(x => x.id === explorerDef.value) || list[0];
    const root = Number(rootSel.value);
    setHighlight(stepsToSet(root, def.steps), null, root, true);
  }

  explorerType.addEventListener("change", () => { fillExplorerDef(); applyExplorer(); });
  explorerDef.addEventListener("change", applyExplorer);
  rootSel.addEventListener("change", applyExplorer);
  btnClearExplorer.addEventListener("click", enterSelectMode);

  // Label mode: note names vs. scale degrees.
  function setLabelMode(mode) {
    labelMode = mode;
    Studio.pressed(btnLabelNames, mode === "names");
    Studio.pressed(btnLabelDegrees, mode === "degrees");
    render();
  }
  btnLabelNames.addEventListener("click", () => setLabelMode("names"));
  btnLabelDegrees.addEventListener("click", () => setLabelMode("degrees"));

  // Root emphasis toggle.
  btnRootEmph.addEventListener("click", () => {
    rootEmphasis = !rootEmphasis;
    Studio.pressed(btnRootEmph, rootEmphasis);
    render();
  });

  const btnFit = document.getElementById("btnFit");
  btnFit.addEventListener("click", fitBoard);

  const btnRotate = document.getElementById("btnRotate");
  btnRotate.addEventListener("click", () => {
    boardRotated = !boardRotated;
    Studio.pressed(btnRotate, boardRotated);
    fitBoard();
  });

  // Fret-range selection: 2 octaves, 1 octave, or a custom start/end range.
  const btnRange2 = document.getElementById("btnRange2");
  const btnRange1 = document.getElementById("btnRange1");
  const btnRangeCustom = document.getElementById("btnRangeCustom");
  const rangeCustomWrap = document.getElementById("rangeCustomWrap");
  const fretStartSel = document.getElementById("fretStartSel");
  const fretEndSel = document.getElementById("fretEndSel");
  const boardTitle = document.getElementById("boardTitle");

  // Populate the custom start/end fret dropdowns (0 = Open .. 24).
  for (let f = 0;f <= FRETS;f++) {
    const o1 = document.createElement("option");
    o1.value = f; o1.textContent = f === 0 ? "Open" : f;
    fretStartSel.appendChild(o1);
    const o2 = document.createElement("option");
    o2.value = f; o2.textContent = f === 0 ? "Open" : f;
    fretEndSel.appendChild(o2);
  }
  fretStartSel.value = "0";
  fretEndSel.value = String(FRETS);

  function setRange(start, end, activeBtn, showCustom) {
    fretStart = start;
    fretEnd = end;
    fretStartSel.value = String(start);
    fretEndSel.value = String(end);
    if (start === 0 && end === FRETS) {
      boardTitle.textContent = "Guitar Fretboard — 2 Octaves (24 Frets)";
    } else if (start === 0 && end === 12) {
      boardTitle.textContent = "Guitar Fretboard — 1 Octave (12 Frets)";
    } else {
      boardTitle.textContent = `Guitar Fretboard — Frets ${start}–${end}`;
    }
    [btnRange2, btnRange1, btnRangeCustom].forEach(button => Studio.pressed(button, button === activeBtn));
    rangeCustomWrap.classList.toggle("hidden", !showCustom);
    render();
  }
  btnRange2.addEventListener("click", () => setRange(0, FRETS, btnRange2, false));
  btnRange1.addEventListener("click", () => setRange(0, 12, btnRange1, false));
  btnRangeCustom.addEventListener("click", () => {
    setRange(Number(fretStartSel.value), Number(fretEndSel.value), btnRangeCustom, true);
  });
  function applyCustomRange() {
    let start = Number(fretStartSel.value);
    let end = Number(fretEndSel.value);
    if (start > end) { // keep the two selects consistent
      end = start;
      fretEndSel.value = String(end);
    }
    setRange(start, end, btnRangeCustom, true);
  }
  fretStartSel.addEventListener("change", applyCustomRange);
  fretEndSel.addEventListener("change", applyCustomRange);

  function resetAll() {
    notes = DEFAULTS.map(n => ({ ...n }));
    settings = { ...DEFAULT_SETTINGS };
    activeColor = settings.active;
    labelMode = "names";
    rootEmphasis = false;
    boardRotated = false;
    fretStart = 0;
    fretEnd = FRETS;
    tuning = Music.tunings[0];
    soundEnabled = false;
    syncInstrument();

    rootSel.value = "9";
    fretStartSel.value = "0";
    fretEndSel.value = String(FRETS);
    rangeCustomWrap.classList.add("hidden");
    boardTitle.textContent = "Guitar Fretboard — 2 Octaves (24 Frets)";
    board.scrollLeft = 0;
    btnRotate.classList.remove("active");
    btnRange1.classList.remove("active");
    btnRangeCustom.classList.remove("active");
    btnRange2.classList.add("active");
    btnLabelDegrees.classList.remove("active");
    btnRootEmph.classList.remove("active");
    btnLabelNames.classList.add("active");
    [btnRotate, btnRange1, btnRangeCustom, btnLabelDegrees, btnRootEmph].forEach(button => Studio.pressed(button, false));
    [btnRange2, btnLabelNames].forEach(button => Studio.pressed(button, true));

    saveSettings();
    save();
    applySettings();
    enterSelectMode();
  }

  function syncInstrument() {
    STRINGS.forEach((string, index) => {
      string.midi = tuning.midi[index];
      string.pc = Music.mod(string.midi);
      string.sub = `(${Music.midiName(string.midi)})`;
    });
    document.getElementById("tuningSelect").value = tuning.id;
    const lowToHigh = [...tuning.midi].reverse();
    document.getElementById("boardTuning").textContent =
      `${tuning.name} tuning, low to high: ${lowToHigh.map(Music.midiName).join(" ")}`;
    document.querySelectorAll(".hero-strings span").forEach((label, index) => {
      label.textContent = Music.noteName(lowToHigh[index]);
    });
    Studio.pressed(document.getElementById("btnSound"), soundEnabled);
    document.getElementById("btnSound").textContent = `Note sound: ${soundEnabled ? "on" : "off"}`;
    Studio.store.write(instrumentKey, { tuning: tuning.id, left: false, sound: soundEnabled });
    if (syncedTuning !== tuning.id) {
      syncedTuning = tuning.id;
      Studio.audio.stop("fretboard");
      window.dispatchEvent(new CustomEvent("studio:tuningchange", { detail: { tuning } }));
    }
  }

  function selectedPitches() {
    return [...new Set([...selectedNotes].map(id => {
      const match = /^s(\d)_f(\d+)$/.exec(id);
      return Music.mod(tuning.midi[Number(match[1])] + Number(match[2]));
    }))];
  }

  function renderIntervals() {
    const pitches = selectMode ? selectedPitches() : currentSet?.size ? [...currentSet] : [];
    pitches.sort((a, b) => currentRoot === null ? a - b :
      Music.mod(a - currentRoot) - Music.mod(b - currentRoot));
    document.getElementById("intervalChips").replaceChildren(...pitches.map(pitch => {
      const chip = Studio.element("span", Music.noteName(pitch), "note-token");
      if (currentRoot === pitch) chip.classList.add("root-token");
      if (currentRoot !== null) {
        chip.append(Studio.element("small", Music.degreeLabel(Music.mod(pitch - currentRoot), explorerDefinition())));
      }
      return chip;
    }));
    document.getElementById("intervalSummary").textContent = selectMode
      ? `${selectedNotes.size} positions selected, ${pitches.length} different pitches.`
      : pitches.length ? `${pitches.length} notes${currentRoot === null ? "" : `, rooted on ${Music.noteName(currentRoot)}`}.`
        : "Choose a scale or chord to see its notes and intervals here.";
    const identify = document.getElementById("identifySelected");
    identify.hidden = !selectMode;
    identify.disabled = pitches.length < 3;
    const viewInLibrary = document.getElementById("viewInLibrary");
    viewInLibrary.hidden = selectMode || !explorerDefinition();
  }

  const presetKey = "esguitar.views.v1";
  function validPreset(value) {
    // Legacy zoom, None and left-handed presets remain loadable.
    const integer = (number, min, max) => Number.isInteger(number) && number >= min && number <= max;
    return value && typeof value.name === "string" && value.name.trim() &&
      typeof value.id === "string" && Music.tunings.some(item => item.id === value.tuning) &&
      typeof value.left === "boolean" && typeof value.sound === "boolean" &&
      integer(value.root, 0, 11) && ["none", "noteOnly", "scale", "chord"].includes(value.type) &&
      (value.type !== "scale" || SCALES.some(item => item.id === value.definition)) &&
      (value.type !== "chord" || CHORDS.some(item => item.id === value.definition)) &&
      ["names", "degrees"].includes(value.labels) && typeof value.emphasis === "boolean" &&
      integer(value.start, 0, 24) && integer(value.end, value.start, 24) &&
      ["fit", "zoom"].includes(value.view) && typeof value.rotated === "boolean" &&
      normalizeHex(value.active) && normalizeHex(value.wood) && validNotes(value.colors) &&
      typeof value.select === "boolean" && typeof value.showInactive === "boolean" &&
      (value.currentRoot === null || integer(value.currentRoot, 0, 11)) &&
      (value.set === null || Array.isArray(value.set) && value.set.every(pitch => integer(pitch, 0, 11))) &&
      Array.isArray(value.selected) && value.selected.every(id => /^s[0-5]_f(?:[0-9]|1[0-9]|2[0-4])$/.test(id)) &&
      ["", "btnNone", "btnNatural", "btnSharp", "btnColorful", "btnSelectNotes"].includes(value.button);
  }
  let presets = Studio.store.read(presetKey, [], value => Array.isArray(value) && value.every(validPreset));
  const savedViews = document.getElementById("savedViews");
  function renderPresets(selected = "") {
    Studio.options(savedViews, [{ value: "", label: "Choose a saved view" },
    ...presets.map(view => ({ value: view.id, label: view.name }))], selected);
  }

  Studio.options(document.getElementById("tuningSelect"), Music.tunings.map(item => ({ value: item.id, label: Music.tuningLabel(item.id) })), tuning.id);
  Studio.listen(document.getElementById("tuningSelect"), "change", event => {
    tuning = Music.definition(Music.tunings, event.target.value);
    selectedNotes.clear();
    syncInstrument();
    render();
    document.getElementById("noteInfo").textContent = "Tuning changed. Choose a note to hear its new pitch.";
  });
  Studio.listen(document.getElementById("btnSound"), "click", async () => {
    if (!soundEnabled) await Studio.audio.ensure();
    soundEnabled = !soundEnabled;
    if (!soundEnabled) Studio.audio.stop("fretboard");
    syncInstrument();
  });
  Studio.listen(document.getElementById("identifySelected"), "click", () => {
    const pitches = selectedPitches();
    if (pitches.length < 3) throw new Error("Select at least three different notes to identify a chord.");
    Studio.tools.findFromNotes(pitches);
    Studio.navigate("tools");
  });
  Studio.listen(document.getElementById("viewInLibrary"), "click", () => {
    const type = explorerType.value;
    if (type !== "scale" && type !== "chord") return;
    Studio.chords.show(Number(rootSel.value), explorerDef.value, type);
  });
  Studio.listen(document.getElementById("saveView"), "click", () => {
    const name = document.getElementById("presetName").value.trim();
    if (!name) throw new Error("Give this view a name before saving.");
    const view = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), name,
      tuning: tuning.id, left: false, sound: soundEnabled,
      root: Number(rootSel.value), type: explorerType.value, definition: explorerDef.value,
      labels: labelMode, emphasis: rootEmphasis, start: fretStart, end: fretEnd,
      view: "fit", rotated: boardRotated, active: activeColor, wood: settings.board,
      colors: structuredClone(notes), select: selectMode, selected: [...selectedNotes],
      currentRoot, set: currentSet === null ? null : [...currentSet], showInactive: showInactiveNotes,
      button: document.querySelector('[data-page="fretboard"] .colorbtn.active')?.id || ""
    };
    const next = [...presets, view];
    if (Studio.store.write(presetKey, next)) {
      presets = next;
      renderPresets(view.id);
      Studio.notify(`Saved "${name}".`);
    }
  });
  Studio.listen(document.getElementById("loadView"), "click", () => {
    const view = presets.find(item => item.id === savedViews.value);
    if (!view) throw new Error("Choose a saved view to load.");
    tuning = Music.definition(Music.tunings, view.tuning);
    soundEnabled = view.sound;
    notes = structuredClone(view.colors);
    activeColor = view.active;
    settings.active = activeColor;
    settings.board = view.wood;
    rootSel.value = String(view.root);
    explorerType.value = view.type;
    fillExplorerDef();
    explorerDef.value = view.definition;
    currentRoot = view.currentRoot;
    currentSet = view.set === null ? null : new Set(view.set);
    selectMode = view.select;
    selectedNotes = new Set(view.selected);
    showInactiveNotes = view.showInactive || (view.type !== "none" && !view.select);
    rootEmphasis = view.emphasis;
    boardRotated = view.rotated;
    syncInstrument();
    setRange(view.start, view.end, view.start === 0 && view.end === 24 ? btnRange2 :
      view.start === 0 && view.end === 12 ? btnRange1 : btnRangeCustom, !(view.start === 0 && [12, 24].includes(view.end)));
    setLabelMode(view.labels);
    if (view.button === "btnNone") enterSelectMode();
    else setActive(view.button ? document.getElementById(view.button) : null);
    Studio.pressed(btnRootEmph, rootEmphasis);
    Studio.pressed(btnRotate, boardRotated);
    applySettings();
    save();
    saveSettings();
    Studio.notify(`Loaded "${view.name}".`);
  });
  Studio.listen(document.getElementById("deleteView"), "click", () => {
    const view = presets.find(item => item.id === savedViews.value);
    if (!view) throw new Error("Choose a saved view to delete.");
    if (!confirm(`Delete the saved view "${view.name}"?`)) return;
    const next = presets.filter(item => item.id !== view.id);
    if (Studio.store.write(presetKey, next)) {
      presets = next;
      renderPresets();
      Studio.notify("Saved view deleted.");
    }
  });
  Object.defineProperty(Studio, "tuning", { get: () => tuning });
  Studio.fretboard = {
    explore({ root, type, id }) {
      Music.noteName(root);
      if (!["scale", "chord", "noteOnly"].includes(type)) throw new Error("Choose a scale, chord, or note.");
      if (type !== "noteOnly") Music.definition(type === "scale" ? SCALES : CHORDS, id);
      rootSel.value = String(Music.mod(root));
      explorerType.value = type;
      fillExplorerDef();
      if (id) explorerDef.value = id;
      applyExplorer();
    },
    get tuning() { return tuning; }
  };
  window.addEventListener("studio:pagechange", event => {
    if (event.detail.page === "fretboard") requestAnimationFrame(fitBoard);
    else Studio.audio.stop("fretboard");
  });
  window.addEventListener("studio:stop-audio", () => {
    soundEnabled = false;
    syncInstrument();
  });
  syncInstrument();
  renderPresets();
  applySettings();
  window.addEventListener("resize", fitBoard);
  window.visualViewport?.addEventListener("resize", fitBoard);
  enterSelectMode();
})();
