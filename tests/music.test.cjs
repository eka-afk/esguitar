const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const context = vm.createContext({ console, Float32Array });
for (const file of ["music.js", "audio.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "Code", "js", file), "utf8"), context, { filename: file });
}
const M = context.GuitarStudio.music;
const audio = context.GuitarStudio.audio;
const plain = value => JSON.parse(JSON.stringify(value));

test("all browser scripts parse and every static control and asset is wired", () => {
  const code = path.join(__dirname, "..", "Code");
  const html = fs.readFileSync(path.join(code, "index.html"), "utf8");
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, "Duplicate HTML control IDs");
  const scripts = ["app.js", ...fs.readdirSync(path.join(code, "js")).filter(file => file.endsWith(".js")).map(file => path.join("js", file))];
  for (const file of scripts) {
    const source = fs.readFileSync(path.join(code, file), "utf8");
    new vm.Script(source, { filename: file });
    for (const match of source.matchAll(/(?:getElementById|\$)\("([^"]+)"\)/g)) {
      assert.ok(ids.includes(match[1]), `${file}: missing control ${match[1]}`);
    }
  }
  for (const match of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)) {
    assert.ok(fs.existsSync(path.join(code, ...match[1].split("/"))), `Missing asset ${match[1]}`);
  }
  assert.deepEqual([...html.matchAll(/data-page="([^"]+)"/g)].map(match => match[1]).sort(),
    ["care", "chords", "fretboard", "learn", "practice", "tools", "training"]);
});

test("standard and alternate tunings preserve the six string pitches", () => {
  assert.deepEqual(plain(M.tunings.find(item => item.id === "standard").midi), [64, 59, 55, 50, 45, 40]);
  assert.equal(M.tunings.find(item => item.id === "dropD").midi[5], 38);
  assert.deepEqual(plain(M.tunings.find(item => item.id === "dadgad").midi), [62, 57, 55, 50, 45, 38]);
  assert.equal(M.midiName(40), "E2");
  assert.equal(M.midiName(64), "E4");
});

test("tuning labels avoid repeating note-based names without mutating pitches", () => {
  const original = plain(M.tunings);
  assert.deepEqual(plain(M.tunings.map(tuning => M.tuningLabel(tuning.id))), [
    "Standard (E A D G B E)",
    "Drop D (D A D G B E)",
    "DADGAD",
    "Open G (D G D G B D)"
  ]);
  assert.deepEqual(plain(M.tunings), original);
  assert.throws(() => M.tuningLabel("unknown"), /Unknown/);
});

test("frequency conversion and signed cents are accurate", () => {
  assert.equal(M.frequency(69), 440);
  assert.equal(M.frequency(69, 442), 442);
  assert.equal(M.pitchFromFrequency(440).name, "A4");
  assert.ok(Math.abs(M.pitchFromFrequency(440 * 2 ** (17 / 1200)).cents - 17) < 0.001);
  assert.ok(Math.abs(M.pitchFromFrequency(440 * 2 ** (-21 / 1200)).cents + 21) < 0.001);
  assert.throws(() => M.pitchFromFrequency(0), /positive/);
  assert.throws(() => M.frequency(69, -440), /positive/);
});

test("major scales and natural-minor harmony use the correct pitch classes", () => {
  assert.deepEqual(plain(M.pitches(2, M.definition(M.scales, "major").steps)), [2, 4, 6, 7, 9, 11, 1]);
  assert.deepEqual(plain(M.diatonic(0).map(chord => chord.name)), ["C", "Dm", "Em", "F", "G", "Am", "Bdim"]);
  assert.deepEqual(plain(M.diatonic(9, "minor").map(chord => chord.name)), ["Am", "Bdim", "C", "Dm", "Em", "F", "G"]);
  assert.throws(() => M.diatonic(0, "unexpected"), /major or minor/);
  assert.throws(() => M.definition(M.chords, "unknown"), /Unknown/);
});

test("scale and chord degrees preserve their musical spelling, not just pitch class", () => {
  for (const [list, id, step, expected] of [
    [M.scales, "lydian", 6, "#4"],
    [M.scales, "blues", 6, "b5"],
    [M.chords, "aug", 8, "#5"],
    [M.chords, "dim7", 9, "bb7"],
    [M.chords, "add9", 2, "9"],
    [M.chords, "add9", 14, "9"]
  ]) {
    assert.equal(M.degreeLabel(step, M.definition(list, id)), expected);
  }
  const majorDegrees = [0, 2, 4, 5, 7, 9, 11, 12, 14];
  for (const pattern of [...M.scales, ...M.chords]) {
    for (const step of pattern.steps) {
      const label = M.degreeLabel(step, pattern);
      if (label === "R") {
        assert.equal(M.mod(step), 0);
        continue;
      }
      const match = /^(bb|b|#)?([1-9])$/.exec(label);
      assert.ok(match, `${pattern.id}: invalid degree ${label}`);
      const alteration = match[1] === "bb" ? -2 : match[1] === "b" ? -1 : match[1] === "#" ? 1 : 0;
      assert.equal(M.mod(majorDegrees[Number(match[2]) - 1] + alteration), M.mod(step), `${pattern.id}: ${label}`);
    }
  }
  assert.equal(M.degreeLabel(0, M.chords[0]), "R");
  assert.equal(M.degreeLabel(2), "2");
  assert.throws(() => M.degreeLabel(1.5), /whole semitone/);
});

test("interval information agrees with the selected scale or chord", () => {
  assert.equal(M.intervalName(6), "Tritone");
  assert.equal(M.intervalName(6, M.definition(M.scales, "lydian")), "Augmented fourth");
  assert.equal(M.intervalName(6, M.definition(M.chords, "dim")), "Diminished fifth");
  assert.equal(M.intervalName(8, M.definition(M.chords, "aug")), "Augmented fifth");
  assert.equal(M.intervalName(9, M.definition(M.chords, "dim7")), "Diminished seventh");
  assert.equal(M.intervalName(2, M.definition(M.chords, "add9")), "Major ninth");
});

for (const chord of M.chords) {
  test(`${chord.name}: all twelve roots have valid, correctly annotated guitar voicings`, () => {
    const open = plain(M.tunings[0].midi).reverse();
    for (let root = 0; root < 12; root++) {
      const expected = plain(M.pitches(root, chord.steps));
      const voicings = M.voicings(root, chord.id);
      assert.ok(voicings.length > 0, `${root}: missing voicing`);
      for (const shape of voicings) {
        assert.equal(shape.frets.length, 6);
        const actual = shape.frets.flatMap((fret, string) => fret < 0 ? [] : [M.mod(open[string] + fret)]);
        assert.ok(actual.every(pitch => expected.includes(pitch)), `${root}/${shape.name}: non-chord tone`);
        assert.ok(shape.omitted.every(step => chord.steps.includes(step) && step === 7), "Only a declared fifth may be omitted");
        const omitted = plain(shape.omitted).map(step => M.mod(root + step));
        assert.ok(expected.every(pitch => actual.includes(pitch) || omitted.includes(pitch)), `${root}/${shape.name}: missing chord tone`);
        assert.ok(shape.frets.every(fret => Number.isInteger(fret) && fret >= -1 && fret <= 24));
        assert.ok(shape.fingers.every(finger => Number.isInteger(finger) && finger >= 0 && finger <= 4));
      }
    }
  });
}

test("alternate-tuning voicings preserve chord tones with playable fingers and fret spans", () => {
  const original = plain(M.tunings);
  for (const tuning of M.tunings.slice(1)) {
    const open = plain(tuning.midi).reverse();
    for (const chord of M.chords) {
      for (let root = 0; root < 12; root++) {
        const shapes = M.voicings(root, chord.id, tuning.id);
        assert.ok(shapes.length > 0, `${tuning.id}/${root}/${chord.id}: missing voicing`);
        const expected = plain(M.pitches(root, chord.steps));
        for (const shape of shapes) {
          const actual = shape.frets.flatMap((fret, string) => fret < 0 ? [] : [M.mod(open[string] + fret)]);
          assert.ok(actual.every(pitch => expected.includes(pitch)), "Non-chord tone");
          assert.ok(expected.every(pitch => actual.includes(pitch) || shape.omitted.some(step => M.mod(root + step) === pitch)), "Missing chord tone");
          assert.equal(shape.frets.length, 6);
          assert.equal(shape.fingers.length, 6);
          assert.ok(shape.frets.every(fret => Number.isInteger(fret) && fret >= -1 && fret <= 24));
          assert.ok(shape.fingers.every(finger => Number.isInteger(finger) && finger >= 0 && finger <= 4));
          const positive = shape.frets.filter(fret => fret > 0);
          if (positive.length) assert.ok(Math.max(...positive) - Math.min(...positive) <= 4, "Excessive fret span");
          shape.frets.forEach((fret, string) => assert.equal(shape.fingers[string] > 0, fret > 0));
          for (const finger of new Set(shape.fingers.filter(value => value > 0))) {
            const strings = shape.fingers.flatMap((value, string) => value === finger ? [string] : []);
            const fret = shape.frets[strings[0]];
            assert.ok(strings.every(string => shape.frets[string] === fret), "A finger cannot cover different frets");
            for (let string = strings[0]; string <= strings.at(-1); string++) {
              assert.ok(shape.frets[string] >= fret, "A barre cannot cross an open, muted, or lower-fretted string");
            }
          }
        }
      }
    }
  }
  assert.deepEqual(plain(M.tunings), original);
});

test("open-G voicings use the open strings and reject unknown tunings", () => {
  assert.ok(M.voicings(7, "major", "openG").some(shape =>
    shape.frets.join(",") === "-1,0,0,0,0,0" && shape.fingers.every(finger => finger === 0)));
  assert.throws(() => M.voicings(0, "major", "unknown"), /Unknown/);
});

test("inversions raise the bass while preserving all chord tones", () => {
  const steps = M.definition(M.chords, "major").steps;
  assert.deepEqual(plain(M.chordMidi(0, steps)), [48, 52, 55]);
  assert.deepEqual(plain(M.chordMidi(0, steps, 1)), [52, 55, 60]);
  assert.deepEqual(plain(M.chordMidi(0, steps, 2)), [55, 60, 64]);
  assert.throws(() => M.chordMidi(0, steps, 3), /inversion/);
});

test("transposition preserves qualities, slash basses, and separators", () => {
  assert.equal(M.transpose("C F Am G", 2), "D G Bm A");
  assert.equal(M.transpose("C/G | Dm7, Fmaj7", 2), "D/A | Em7, Gmaj7");
  assert.equal(M.transpose("Am F C G", 3, true), "Cm Ab Eb Bb");
  assert.equal(M.transpose("D G Bm A", -2), "C F Am G");
  assert.equal(M.transpose("Bb/D Eb F7", 2, true), "C/E F G7");
  assert.throws(() => M.transpose("Cbanana", 2), /Unsupported chord/);
  assert.throws(() => M.transpose(" | ", 2), /chord names/);
  assert.throws(() => M.transpose("", 2), /at least one/);
});

test("every supported chord quality transposes correctly in every key and capo position", () => {
  for (let root = 0; root < 12; root++) {
    for (const chord of M.chords) {
      for (let shift = -12; shift <= 12; shift++) {
        const symbol = M.noteName(root) + chord.symbol + "/" + M.noteName(root + 7);
        const result = M.parseChord(M.transpose(symbol, shift));
        assert.equal(result.root, M.mod(root + shift));
        assert.equal(result.bass, M.mod(root + 7 + shift));
        assert.equal(result.quality, chord.id);
      }
    }
  }
});

test("chord finder distinguishes exact matches from additional tones", () => {
  const exact = plain(M.findChords([0, 4, 7, 0]));
  assert.ok(exact.some(chord => chord.name === "C"));
  assert.ok(!exact.some(chord => chord.name === "Am7"));
  assert.ok(M.findChords([0, 4, 7], true).some(chord => chord.name === "Am7"));
  assert.ok(M.findChords([9, 0, 4]).some(chord => chord.name === "Am"));
  assert.throws(() => M.findChords([0, 4]), /at least three/);
  assert.throws(() => M.findChords([0, 4, NaN]), /valid/);
});

test("rhythm scoring ignores the first-tap offset and measures timing error", () => {
  assert.deepEqual(plain(M.scoreRhythm([0, 1, 2], [75, 1075, 2075], 60)), { averageMs: 0, score: 100 });
  assert.deepEqual(plain(M.scoreRhythm([0, 1, 2], [50, 1150, 2350], 60)), { averageMs: 200, score: 80 });
  assert.equal(M.scoreRhythm([0, 0.5, 1.5, 3], [0, 375, 1125, 2250], 80).score, 100);
  assert.throws(() => M.scoreRhythm([0, 1, 2], [0, 1000], 60), /exactly 3/);
  assert.throws(() => M.scoreRhythm([0, 1], [0, NaN], 60), /exactly/);
});

function signal(hertz, sampleRate, harmonic = false) {
  return Float32Array.from({ length: 4096 }, (_, index) => {
    const phase = 2 * Math.PI * hertz * index / sampleRate;
    return 0.25 * Math.sin(phase) + (harmonic ? 0.3 * Math.sin(phase * 2) + 0.08 * Math.sin(phase * 3) : 0) + 0.04;
  });
}

for (const sampleRate of [44100, 48000]) {
  test(`pitch detector measures all standard guitar strings at ${sampleRate} Hz`, () => {
    for (const midi of [40, 45, 50, 55, 59, 64, 69]) {
      const hertz = M.frequency(midi);
      const result = audio.detectPitch(signal(hertz, sampleRate), sampleRate);
      assert.ok(result, `No pitch detected for ${M.midiName(midi)}`);
      assert.ok(Math.abs(1200 * Math.log2(result.frequency / hertz)) < 4, `${M.midiName(midi)} exceeds four cents error`);
      assert.ok(result.clarity > 0.85);
    }
  });
}

test("pitch detection finds the fundamental with strong harmonics", () => {
  const hertz = M.frequency(40);
  const result = audio.detectPitch(signal(hertz, 48000, true), 48000);
  assert.ok(result);
  assert.ok(Math.abs(1200 * Math.log2(result.frequency / hertz)) < 4);
});

test("all alternate-tuning strings remain within four cents at every supported calibration", () => {
  const pitches = new Set(M.tunings.flatMap(tuning => plain(tuning.midi)));
  for (const sampleRate of [44100, 48000]) {
    for (const reference of [430, 440, 450]) {
      for (const midi of pitches) {
        const hertz = M.frequency(midi, reference);
        const result = audio.detectPitch(signal(hertz, sampleRate, true), sampleRate);
        assert.ok(result, `${M.midiName(midi)} at ${reference} Hz`);
        assert.ok(Math.abs(1200 * Math.log2(result.frequency / hertz)) < 4);
      }
    }
  }
});

test("pitch detection rejects silence, noise, and invalid buffers", () => {
  assert.equal(audio.detectPitch(new Float32Array(4096), 48000), null);
  let seed = 12345;
  const noise = Float32Array.from({ length: 4096 }, () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 2 ** 32 - 0.5) * 0.3;
  });
  assert.equal(audio.detectPitch(noise, 48000), null);
  assert.throws(() => audio.detectPitch(new Float32Array(128), 48000), /512 samples/);
});
