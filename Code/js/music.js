(() => {
  "use strict";

  const sharps = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const flats = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  const names = sharps.map((name, index) => name === flats[index] ? name : `${name} / ${flats[index]}`);
  const degrees = ["R", "b2", "2", "b3", "3", "4", "b5", "5", "b6", "6", "b7", "7"];
  const intervals = ["Unison", "Minor second", "Major second", "Minor third", "Major third",
    "Perfect fourth", "Tritone", "Perfect fifth", "Minor sixth", "Major sixth",
    "Minor seventh", "Major seventh", "Octave"];
  const tunings = [
    { id: "standard", name: "Standard", midi: [64, 59, 55, 50, 45, 40] },
    { id: "dropD", name: "Drop D", midi: [64, 59, 55, 50, 45, 38] },
    { id: "dadgad", name: "DADGAD", midi: [62, 57, 55, 50, 45, 38] },
    { id: "openG", name: "Open G", midi: [62, 59, 55, 50, 43, 38] }
  ];
  const scales = [
    { id: "major", name: "Major (Ionian)", steps: [0, 2, 4, 5, 7, 9, 11], use: "A bright home base for melodies and major-key harmony." },
    { id: "naturalMinor", name: "Natural minor (Aeolian)", steps: [0, 2, 3, 5, 7, 8, 10], use: "A darker sound for minor-key melodies and progressions." },
    { id: "pentaMajor", name: "Major pentatonic", steps: [0, 2, 4, 7, 9], use: "Five melodic notes for country, pop, and major-key improvisation." },
    { id: "pentaMinor", name: "Minor pentatonic", steps: [0, 3, 5, 7, 10], use: "A practical starting point for rock and blues lead playing." },
    { id: "blues", name: "Blues", steps: [0, 3, 5, 6, 7, 10], use: "Minor pentatonic with a passing flat fifth. Resolve that tension deliberately." },
    { id: "dorian", name: "Dorian", steps: [0, 2, 3, 5, 7, 9, 10], use: "A minor sound with a natural sixth, useful over matching minor harmony." },
    { id: "phrygian", name: "Phrygian", steps: [0, 1, 3, 5, 7, 8, 10], use: "A minor sound with a close, tense flat second." },
    { id: "lydian", name: "Lydian", steps: [0, 2, 4, 6, 7, 9, 11], formula: "R 2 3 #4 5 6 7", use: "A major sound with a raised fourth that creates an open, floating color." },
    { id: "mixolydian", name: "Mixolydian", steps: [0, 2, 4, 5, 7, 9, 10], use: "Major with a flat seventh; try it over a matching dominant seventh chord." },
    { id: "harmonicMinor", name: "Harmonic minor", steps: [0, 2, 3, 5, 7, 8, 11], use: "Minor with a raised seventh, creating a stronger pull back to the root." },
    { id: "melodicMinor", name: "Melodic minor", steps: [0, 2, 3, 5, 7, 9, 11], use: "The ascending melodic-minor form, also used in both directions in jazz." }
  ];
  const chords = [
    { id: "major", name: "Major", symbol: "", steps: [0, 4, 7], formula: "1 3 5", use: "Stable and bright. Built from a root, major third, and perfect fifth." },
    { id: "minor", name: "Minor", symbol: "m", steps: [0, 3, 7], formula: "1 b3 5", use: "A minor third gives this triad its darker character." },
    { id: "dom7", name: "Dominant 7", symbol: "7", steps: [0, 4, 7, 10], formula: "1 3 5 b7", use: "Tense and directional. Often resolves down a fifth to a tonic chord." },
    { id: "maj7", name: "Major 7", symbol: "maj7", steps: [0, 4, 7, 11], formula: "1 3 5 7", use: "A softer major color with a major seventh above the root." },
    { id: "min7", name: "Minor 7", symbol: "m7", steps: [0, 3, 7, 10], formula: "1 b3 5 b7", use: "A mellow minor color, common in soul, jazz, and pop." },
    { id: "dim", name: "Diminished", symbol: "dim", steps: [0, 3, 6], formula: "1 b3 b5", use: "An unstable triad, useful as a passing or leading-tone chord." },
    { id: "dim7", name: "Diminished 7", symbol: "dim7", steps: [0, 3, 6, 9], formula: "1 b3 b5 bb7", use: "A symmetrical stack of minor thirds. Its diminished seventh sounds like a sixth." },
    { id: "aug", name: "Augmented", symbol: "aug", steps: [0, 4, 8], formula: "1 3 #5", use: "An unsettled major triad with a raised fifth." },
    { id: "sus2", name: "Suspended 2", symbol: "sus2", steps: [0, 2, 7], formula: "1 2 5", use: "The second replaces the third for an open, neither-major-nor-minor sound." },
    { id: "sus4", name: "Suspended 4", symbol: "sus4", steps: [0, 5, 7], formula: "1 4 5", use: "The fourth replaces the third; try resolving it to a major third." },
    { id: "add9", name: "Add 9", symbol: "add9", steps: [0, 4, 7, 14], formula: "1 3 5 9", use: "A major triad with an added ninth, without a seventh." },
    { id: "six", name: "Major 6", symbol: "6", steps: [0, 4, 7, 9], formula: "1 3 5 6", use: "A warm major color with an added sixth." }
  ];
  const shapes = [
    ["major", 4, [0, 2, 2, 1, 0, 0], [1, 3, 4, 2, 1, 1], [0, 2, 3, 1, 0, 0]],
    ["major", 9, [-1, 0, 2, 2, 2, 0], [0, 1, 3, 3, 3, 1], [0, 0, 1, 2, 3, 0]],
    ["minor", 4, [0, 2, 2, 0, 0, 0], [1, 3, 4, 1, 1, 1], [0, 2, 3, 0, 0, 0]],
    ["minor", 9, [-1, 0, 2, 2, 1, 0], [0, 1, 3, 4, 2, 1], [0, 0, 2, 3, 1, 0]],
    ["dom7", 4, [0, 2, 0, 1, 0, 0], [1, 3, 1, 2, 1, 1], [0, 2, 0, 1, 0, 0]],
    ["dom7", 9, [-1, 0, 2, 0, 2, 0], [0, 1, 3, 1, 4, 1], [0, 0, 2, 0, 3, 0]],
    ["maj7", 4, [0, 2, 1, 1, 0, 0], [1, 4, 2, 3, 1, 1], [0, 3, 1, 2, 0, 0]],
    ["maj7", 9, [-1, 0, 2, 1, 2, 0], [0, 1, 3, 2, 4, 1], [0, 0, 2, 1, 3, 0]],
    ["min7", 4, [0, 2, 0, 0, 0, 0], [1, 3, 1, 1, 1, 1], [0, 2, 0, 0, 0, 0]],
    ["min7", 9, [-1, 0, 2, 0, 1, 0], [0, 1, 3, 1, 2, 1], [0, 0, 2, 0, 1, 0]],
    ["dim", 9, [-1, 0, 1, 2, 1, -1], [0, 1, 2, 4, 3, 0], [0, 0, 1, 3, 2, 0]],
    ["dim7", 9, [-1, 0, 1, 2, 1, 2], [0, 1, 2, 3, 2, 4], [0, 0, 1, 2, 1, 3]],
    ["aug", 4, [0, -1, 2, 1, 1, 0], [1, 0, 4, 2, 3, 1], [0, 0, 3, 1, 2, 0]],
    ["sus2", 9, [-1, 0, 2, 2, 0, 0], [0, 1, 3, 4, 1, 1], [0, 0, 1, 2, 0, 0]],
    ["sus4", 4, [0, 2, 2, 2, 0, 0], [1, 3, 4, 4, 1, 1], [0, 1, 2, 3, 0, 0]],
    ["sus4", 9, [-1, 0, 2, 2, 3, 0], [0, 1, 2, 3, 4, 1], [0, 0, 1, 2, 3, 0]],
    ["add9", 9, [-1, 0, 2, 4, 2, 0], [0, 1, 2, 4, 3, 1], [0, 0, 1, 4, 2, 0]],
    ["six", 9, [-1, 0, 2, 2, 2, 2], [0, 1, 3, 3, 3, 3], [0, 0, 1, 1, 1, 1]]
  ];
  const openShapes = [
    [0, "major", [-1, 3, 2, 0, 1, 0], [0, 3, 2, 0, 1, 0]],
    [7, "major", [3, 2, 0, 0, 0, 3], [2, 1, 0, 0, 0, 3]],
    [2, "major", [-1, -1, 0, 2, 3, 2], [0, 0, 0, 1, 3, 2]],
    [2, "minor", [-1, -1, 0, 2, 3, 1], [0, 0, 0, 2, 3, 1]],
    [0, "dom7", [-1, 3, 2, 3, 1, 0], [0, 3, 2, 4, 1, 0], [7]],
    [7, "dom7", [3, 2, 0, 0, 0, 1], [3, 2, 0, 0, 0, 1]],
    [2, "dom7", [-1, -1, 0, 2, 1, 2], [0, 0, 0, 2, 1, 3]],
    [0, "maj7", [-1, 3, 2, 0, 0, 0], [0, 3, 2, 0, 0, 0]]
  ];

  function mod(value, divisor = 12) {
    return ((value % divisor) + divisor) % divisor;
  }

  function noteName(pitch, preferFlats = false) {
    if (!Number.isInteger(pitch)) throw new Error("A note must be an integer pitch.");
    return (preferFlats ? flats : sharps)[mod(pitch)];
  }

  function keyNoteName(pitch, root) {
    const flatKeys = new Set([1, 3, 5, 6, 8, 10]);
    const preferFlats = flatKeys.has(mod(root));
    return noteName(pitch, preferFlats);
  }

  function midiName(midi) {
    return `${noteName(midi)}${Math.floor(midi / 12) - 1}`;
  }

  function frequency(midi, reference = 440) {
    if (!Number.isFinite(midi) || !Number.isFinite(reference) || reference <= 0) {
      throw new Error("A valid note and positive tuning reference are required.");
    }
    return reference * 2 ** ((midi - 69) / 12);
  }

  function pitchFromFrequency(hertz, reference = 440) {
    if (!Number.isFinite(hertz) || hertz <= 0 || !Number.isFinite(reference) || reference <= 0) {
      throw new Error("Frequency and tuning reference must be positive numbers.");
    }
    const midi = Math.round(69 + 12 * Math.log2(hertz / reference));
    return { midi, name: midiName(midi), cents: 1200 * Math.log2(hertz / frequency(midi, reference)) };
  }

  function definition(list, id) {
    const found = list.find(item => item.id === id);
    if (!found) throw new Error(`Unknown music definition: ${id}`);
    return found;
  }

  function tuningLabel(id) {
    const tuning = definition(tunings, id);
    const notes = [...tuning.midi].reverse().map(midi => noteName(midi));
    const isNoteSequence = tuning.name.replace(/\s+/g, "").toUpperCase() === notes.join("");
    return isNoteSequence ? tuning.name : `${tuning.name} (${notes.join(" ")})`;
  }

  function pitches(root, steps) {
    return [...new Set(steps.map(step => mod(root + step)))];
  }

  function degreeLabel(step, pattern) {
    if (!Number.isInteger(step)) throw new Error("An interval must use whole semitones.");
    const pitch = mod(step);
    const index = pattern?.steps.findIndex(offset => mod(offset) === pitch);
    const label = index >= 0 && pattern.formula ? pattern.formula.split(" ")[index] : degrees[pitch];
    return label === "1" ? "R" : label;
  }

  function intervalName(step, pattern) {
    const label = degreeLabel(step, pattern);
    const spellings = {
      "#4": "Augmented fourth", b5: "Diminished fifth", "#5": "Augmented fifth",
      bb7: "Diminished seventh", "9": "Major ninth"
    };
    return (pattern && spellings[label]) || intervals[mod(step)];
  }

  function chordMidi(root, steps, inversion = 0) {
    if (!Number.isInteger(inversion) || inversion < 0 || inversion >= steps.length) {
      throw new Error("Choose an inversion within this chord.");
    }
    const notes = steps.map(step => 48 + mod(root) + step).sort((a, b) => a - b);
    for (let index = 0;index < inversion;index++) {
      let note = notes.shift() + 12;
      while (note <= notes[notes.length - 1]) note += 12;
      notes.push(note);
    }
    return notes;
  }

  function tunedVoicing(shape, root, chord, tuning) {
    const open = [...tuning.midi].reverse();
    const standard = [...tunings[0].midi].reverse();
    let adjusted = shape.frets.map((fret, string) => fret < 0 ? -1 : fret + standard[string] - open[string]);
    if (adjusted.every(fret => fret < 0 || fret >= 12)) adjusted = adjusted.map(fret => fret < 0 ? -1 : fret - 12);
    const required = pitches(root, chord.steps.filter(step => !shape.omitted.includes(step)));
    let best = null;
    // Drop duplicate tones when a retuned shape needs more than four fingers.
    for (let mask = 0;mask < 64;mask++) {
      const frets = adjusted.map((fret, string) => mask & (1 << string) ? fret : -1);
      if (frets.some(fret => fret < -1 || fret > 24)) continue;
      const tones = frets.flatMap((fret, string) => fret < 0 ? [] : [mod(open[string] + fret)]);
      if (!required.every(pitch => tones.includes(pitch))) continue;
      const positive = frets.filter(fret => fret > 0);
      if (positive.length && Math.max(...positive) - Math.min(...positive) > 4) continue;
      const fingers = Array(6).fill(0);
      let finger = 0;
      for (const fret of [...new Set(positive)].sort((a, b) => a - b)) {
        let barre = false;
        frets.forEach((value, string) => {
          if (value < fret) barre = false;
          if (value === fret) {
            if (!barre) { finger++; barre = true; }
            fingers[string] = finger;
          }
        });
      }
      if (finger > 4) continue;
      if (!best || tones.length > best.count || tones.length === best.count && finger < best.fingerCount) {
        best = { frets, fingers, count: tones.length, fingerCount: finger };
      }
    }
    if (!best) return null;
    const base = best.frets.includes(0) ? 0 : Math.min(...best.frets.filter(fret => fret > 0));
    return {
      ...shape, name: base === 0 ? "Open position" : `${tuning.name} / fret ${base}`,
      frets: best.frets, fingers: best.fingers, barre: base
    };
  }

  function voicings(root, id, tuningId = "standard") {
    const chord = definition(chords, id);
    const tuning = definition(tunings, tuningId);
    const results = openShapes.filter(shape => shape[0] === mod(root) && shape[1] === id)
      .map(shape => ({ name: "Open position", frets: shape[2], fingers: shape[3], barre: 0, omitted: shape[4] || [] }));
    const movable = shapes.filter(shape => shape[0] === id).map(shape => {
      const base = mod(root - shape[1]);
      return {
        name: base === 0 ? "Open position" : `${noteName(shape[1])}-shape / fret ${base}`,
        frets: shape[2].map(fret => fret < 0 ? -1 : fret + base),
        fingers: base === 0 ? shape[4] : shape[3],
        barre: base,
        omitted: []
      };
    }).sort((a, b) => a.barre - b.barre);
    for (const shape of movable) {
      if (!results.some(result => result.frets.join(",") === shape.frets.join(","))) results.push(shape);
    }
    if (tuning.id === "standard") return results;
    const tuned = [];
    for (const shape of results) {
      const adjusted = tunedVoicing(shape, root, chord, tuning);
      if (adjusted && !tuned.some(result => result.frets.join(",") === adjusted.frets.join(","))) tuned.push(adjusted);
    }
    return tuned;
  }

  const aliases = {
    "": "major", maj: "major", M: "major", m: "minor", min: "minor",
    "7": "dom7", maj7: "maj7", M7: "maj7", m7: "min7", min7: "min7",
    dim: "dim", dim7: "dim7", aug: "aug", "+": "aug", sus2: "sus2",
    sus4: "sus4", sus: "sus4", add9: "add9", "6": "six"
  };
  const naturalPitches = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  function parseNote(letter, accidental = "") {
    return mod(naturalPitches[letter.toUpperCase()] + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0));
  }

  function parseChord(symbol) {
    const match = /^([A-Ga-g])([#b]?)([^/\s]*)(?:\/([A-Ga-g])([#b]?))?$/.exec(symbol);
    if (!match || !Object.hasOwn(aliases, match[3])) {
      throw new Error(`Unsupported chord "${symbol}". Use major, m, 7, maj7, m7, dim, dim7, aug, sus2, sus4, add9, or 6.`);
    }
    return {
      root: parseNote(match[1], match[2]), suffix: match[3],
      quality: aliases[match[3]], bass: match[4] ? parseNote(match[4], match[5]) : null
    };
  }

  function transpose(text, semitones, preferFlats = false) {
    if (!text.trim()) throw new Error("Enter at least one chord to transpose.");
    if (!Number.isInteger(semitones)) throw new Error("Transposition must use whole semitones.");
    let count = 0;
    const result = text.split(/(\s+|\|+|,)/).map(token => {
      if (!token || /^[\s|,]+$/.test(token)) return token;
      const chord = parseChord(token);
      count++;
      return noteName(chord.root + semitones, preferFlats) + chord.suffix +
        (chord.bass === null ? "" : "/" + noteName(chord.bass + semitones, preferFlats));
    }).join("");
    if (!count) throw new Error("Enter chord names, not just separators.");
    return result;
  }

  function diatonic(root, mode = "major") {
    if (mode !== "major" && mode !== "minor") throw new Error("Choose a major or minor key.");
    const steps = definition(scales, mode === "major" ? "major" : "naturalMinor").steps;
    const qualities = mode === "major"
      ? ["major", "minor", "minor", "major", "major", "minor", "dim"]
      : ["minor", "dim", "major", "minor", "minor", "major", "major"];
    const romans = mode === "major" ? ["I", "ii", "iii", "IV", "V", "vi", "vii dim"]
      : ["i", "ii dim", "III", "iv", "v", "VI", "VII"];
    return steps.map((step, index) => {
      const quality = definition(chords, qualities[index]);
      const pitch = mod(root + step);
      return { root: pitch, quality: quality.id, name: noteName(pitch) + quality.symbol, roman: romans[index] };
    });
  }

  function findChords(notes, includeExtensions = false) {
    if (!Array.isArray(notes) || notes.some(note => !Number.isInteger(note))) {
      throw new Error("Choose valid whole-number note pitches.");
    }
    const selected = [...new Set(notes.map(note => mod(note)))];
    if (selected.length < 3) throw new Error("Choose at least three different notes.");
    const matches = [];
    for (let root = 0;root < 12;root++) {
      for (const chord of chords) {
        const tones = pitches(root, chord.steps);
        if (selected.every(note => tones.includes(note)) &&
          (includeExtensions || tones.length === selected.length)) {
          matches.push({ root, quality: chord.id, name: noteName(root) + chord.symbol, extra: tones.length - selected.length });
        }
      }
    }
    return matches.sort((a, b) => a.extra - b.extra || a.root - b.root);
  }

  function scoreRhythm(pattern, taps, bpm) {
    if (!Number.isFinite(bpm) || bpm <= 0 || pattern.length < 2 || taps.length !== pattern.length ||
      pattern.some((beat, index) => !Number.isFinite(beat) || index > 0 && beat <= pattern[index - 1]) ||
      taps.some((time, index) => !Number.isFinite(time) || index > 0 && time <= taps[index - 1])) {
      throw new Error(`Tap exactly ${pattern.length} times at a valid tempo.`);
    }
    const beat = 60000 / bpm;
    const errors = pattern.slice(1).map((position, index) =>
      Math.abs((taps[index + 1] - taps[0]) - (position - pattern[0]) * beat));
    const average = errors.reduce((sum, error) => sum + error, 0) / errors.length;
    return { averageMs: Math.round(average), score: Math.max(0, Math.round(100 * (1 - average / beat))) };
  }

  globalThis.GuitarStudio = globalThis.GuitarStudio || {};
  globalThis.GuitarStudio.music = {
    sharps, flats, names, degrees, intervals, tunings, scales, chords,
    circle: [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5],
    mod, noteName, keyNoteName, midiName, frequency, pitchFromFrequency, definition, tuningLabel,
    pitches, degreeLabel, intervalName, chordMidi, voicings, parseChord, transpose, diatonic, findChords, scoreRhythm
  };
})();
