(() => {
  "use strict";

  const studio = globalThis.GuitarStudio;
  let context;
  let master;
  const groups = new Map();
  const generations = new Map();

  async function ensure() {
    const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContext) throw new Error("This browser does not support Web Audio. Try a current browser.");
    if (!context || context.state === "closed") {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.18;
      master.connect(context.destination);
    }
    if (context.state === "suspended") await context.resume();
    if (context.state !== "running") throw new Error("Audio is blocked. Allow sound for this site and try again.");
    return context;
  }

  function tone(hertz, when, duration = 0.7, group = "notes", volume = 0.5, click = false) {
    if (![hertz, when, duration, volume].every(Number.isFinite) || hertz <= 0 || duration <= 0 || volume <= 0) {
      throw new Error("Tones need a positive frequency, duration, volume, and valid start time.");
    }
    if (!context || context.state !== "running") throw new Error("Start audio with a button before playing a tone.");
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = Math.max(context.currentTime, when);
    oscillator.type = click ? "sine" : "triangle";
    oscillator.frequency.value = hertz;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain);
    gain.connect(master);
    if (!groups.has(group)) groups.set(group, new Set());
    groups.get(group).add(oscillator);
    oscillator.onended = () => {
      groups.get(group)?.delete(oscillator);
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  function stop(group) {
    generations.set(group, (generations.get(group) || 0) + 1);
    const nodes = groups.get(group);
    if (!nodes) return;
    for (const oscillator of nodes) oscillator.stop();
    nodes.clear();
  }

  function stopAll() {
    for (const group of new Set([...groups.keys(), ...generations.keys()])) stop(group);
  }

  async function playNotes(notes, { spacing = 0, duration = 0.75, group = "notes", replace = true, reference = 440 } = {}) {
    if (!Array.isArray(notes) || notes.length === 0 || notes.some(note => !Number.isInteger(note)) ||
      !Number.isFinite(spacing) || spacing < 0 || !Number.isFinite(duration) || duration <= 0 ||
      !Number.isFinite(reference) || reference <= 0) throw new Error("Choose valid notes and playback settings.");
    if (replace) stop(group);
    if (!generations.has(group)) generations.set(group, 0);
    const generation = generations.get(group);
    const audio = await ensure();
    if (generation !== generations.get(group)) return;
    const start = audio.currentTime + 0.03;
    notes.forEach((midi, index) => {
      tone(studio.music.frequency(midi, reference), start + index * spacing, duration, group, 0.65 / Math.sqrt(notes.length));
    });
  }

  function detectPitch(samples, sampleRate) {
    const stride = sampleRate > 32000 ? 2 : 1;
    const length = Math.min(2048, Math.floor(samples.length / stride));
    if (length < 512 || !Number.isFinite(sampleRate) || sampleRate <= 0) {
      throw new Error("Pitch detection needs at least 512 samples at a valid sample rate.");
    }
    const signal = new Float32Array(length);
    let average = 0;
    let energy = 0;
    for (let index = 0;index < length;index++) average += samples[index * stride];
    average /= length;
    for (let index = 0;index < length;index++) {
      signal[index] = samples[index * stride] - average;
      energy += signal[index] ** 2;
    }
    if (Math.sqrt(energy / length) < 0.008) return null;
    const rate = sampleRate / stride;
    const minimum = Math.max(2, Math.floor(rate / 1200));
    const maximum = Math.min(Math.floor(length / 2) - 1, Math.ceil(rate / 60));
    const difference = new Float32Array(maximum + 2);
    let running = 0;
    for (let lag = 1;lag <= maximum + 1;lag++) {
      let sum = 0;
      for (let index = 0;index < length - maximum - 1;index++) {
        sum += (signal[index] - signal[index + lag]) ** 2;
      }
      running += sum;
      difference[lag] = running === 0 ? 1 : sum * lag / running;
    }
    for (let lag = minimum;lag < maximum;lag++) {
      if (difference[lag] < 0.15 && difference[lag] <= difference[lag - 1] &&
        difference[lag] < difference[lag + 1]) {
        const left = difference[lag - 1];
        const middle = difference[lag];
        const right = difference[lag + 1];
        const denominator = 2 * (2 * middle - right - left);
        const correction = denominator === 0 ? 0 : (right - left) / denominator;
        return { frequency: rate / (lag + correction), clarity: 1 - middle };
      }
    }
    return null;
  }

  studio.audio = {
    ensure, tone, stop, stopAll, playNotes, detectPitch,
    get context() { return context; }
  };
  globalThis.addEventListener?.("pagehide", stopAll);
})();
