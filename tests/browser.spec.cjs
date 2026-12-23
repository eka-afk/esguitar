const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { test: base, expect } = require("@playwright/test");

const home = pathToFileURL(path.join(__dirname, "..", "Code", "index.html")).href;
const exercised = new Set();
const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const flats = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const mod = value => (value % 12 + 12) % 12;
const midiName = midi => `${names[mod(midi)]}${Math.floor(midi / 12) - 1}`;
const tunings = {
  standard: [64, 59, 55, 50, 45, 40],
  dropD: [64, 59, 55, 50, 45, 38],
  dadgad: [62, 57, 55, 50, 45, 38],
  openG: [62, 59, 55, 50, 43, 38]
};
const chords = {
  major: ["", [0, 4, 7], "1 3 5"],
  minor: ["m", [0, 3, 7], "1 b3 5"],
  dom7: ["7", [0, 4, 7, 10], "1 3 5 b7"],
  maj7: ["maj7", [0, 4, 7, 11], "1 3 5 7"],
  min7: ["m7", [0, 3, 7, 10], "1 b3 5 b7"],
  dim: ["dim", [0, 3, 6], "1 b3 b5"],
  dim7: ["dim7", [0, 3, 6, 9], "1 b3 b5 bb7"],
  aug: ["aug", [0, 4, 8], "1 3 #5"],
  sus2: ["sus2", [0, 2, 7], "1 2 5"],
  sus4: ["sus4", [0, 5, 7], "1 4 5"],
  add9: ["add9", [0, 4, 7, 14], "1 3 5 9"],
  six: ["6", [0, 4, 7, 9], "1 3 5 6"]
};
const scales = {
  major: [[0, 2, 4, 5, 7, 9, 11], "R 2 3 4 5 6 7"],
  naturalMinor: [[0, 2, 3, 5, 7, 8, 10], "R 2 b3 4 5 b6 b7"],
  pentaMajor: [[0, 2, 4, 7, 9], "R 2 3 5 6"],
  pentaMinor: [[0, 3, 5, 7, 10], "R b3 4 5 b7"],
  blues: [[0, 3, 5, 6, 7, 10], "R b3 4 b5 5 b7"],
  dorian: [[0, 2, 3, 5, 7, 9, 10], "R 2 b3 4 5 6 b7"],
  phrygian: [[0, 1, 3, 5, 7, 8, 10], "R b2 b3 4 5 b6 b7"],
  lydian: [[0, 2, 4, 6, 7, 9, 11], "R 2 3 #4 5 6 7"],
  mixolydian: [[0, 2, 4, 5, 7, 9, 10], "R 2 3 4 5 6 b7"],
  harmonicMinor: [[0, 2, 3, 5, 7, 8, 11], "R 2 b3 4 5 b6 7"],
  melodicMinor: [[0, 2, 3, 5, 7, 9, 11], "R 2 b3 4 5 6 7"]
};

async function rememberControls(page) {
  for (const id of await page.evaluate(() => [...globalThis.__auditControls])) exercised.add(id);
}

const test = base.extend({
  page: async ({ page }, use, testInfo) => {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(() => {
      globalThis.__auditControls = new Set();
      globalThis.__audioCalls = [];
      for (const event of ["click", "input", "change", "keydown", "pointerup", "dblclick"]) {
        document.addEventListener(event, e => {
          const control = e.target.closest?.("button,input,select,textarea,a,summary");
          if (control?.id) globalThis.__auditControls.add(control.id);
        }, true);
      }
      document.addEventListener("DOMContentLoaded", () => {
        const audio = globalThis.GuitarStudio.audio;
        const playNotes = audio.playNotes;
        const tone = audio.tone;
        audio.playNotes = (notes, options = {}) => {
          globalThis.__audioCalls.push({ kind: "notes", notes: [...notes], options: { ...options } });
          return playNotes(notes, options);
        };
        audio.tone = (...args) => {
          globalThis.__audioCalls.push({ kind: "tone", frequency: args[0], group: args[3] });
          return tone(...args);
        };
      });
    });
    await page.goto(home, { waitUntil: "domcontentloaded" });
    try {
      await use(page);
    } finally {
      await rememberControls(page);
      fs.mkdirSync(testInfo.project.outputDir, { recursive: true });
      fs.appendFileSync(path.join(testInfo.project.outputDir, "controls.jsonl"), JSON.stringify([...exercised]) + "\n");
      expect(errors, "Uncaught browser errors").toEqual([]);
    }
  }
});

async function go(page, section) {
  await page.locator(`[data-nav="${section}"]`).click({ noWaitAfter: true });
  await expect(page.locator(`[data-page="${section}"]`)).toBeVisible();
}

async function reload(page) {
  await rememberControls(page);
  await page.reload({ waitUntil: "domcontentloaded" });
}

async function color(page, selector, value) {
  await page.locator(selector).evaluate((input, next) => {
    input.value = next;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}

function relativeLuminance(color) {
  const [r, g, b] = color.match(/[\d.]+/g).slice(0, 3).map(channel => {
    const value = Number(channel) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

async function playback(page) {
  await expect.poll(() => page.evaluate(() => GuitarStudio.audio.context?.state)).toBe("running");
  return page.evaluate(() => globalThis.__audioCalls.filter(call => call.kind === "notes").at(-1));
}

async function errorMessage(page, message) {
  await expect(page.locator("#studioToast")).toHaveAttribute("role", "alert");
  await expect(page.locator("#studioToast")).toContainText(message);
}

async function pauseClock(page) {
  const start = new Date("2026-01-01T12:00:00Z");
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1000));
}

test("navigation, history, skip link, invalid routes, theme and global stop", async ({ page }) => {
  const sections = {
    fretboard: "Fretboard", chords: "Chords & scales", practice: "Practice room",
    learn: "Learning hub", training: "Ear & rhythm", tools: "Guitar tools", care: "Help & care"
  };
  for (const [section, title] of Object.entries(sections)) {
    await go(page, section);
    await expect(page).toHaveTitle(`${title} | ES Guitar`);
    await expect(page.locator("[data-page]:visible")).toHaveCount(1);
    await expect(page.locator(`[data-nav="${section}"]`)).toHaveAttribute("aria-current", "page");
  }
  await page.goBack();
  await expect(page.locator('[data-page="tools"]')).toBeVisible();
  await page.goForward();
  await expect(page.locator('[data-page="care"]')).toBeVisible();
  await page.locator("#skipLink").focus();
  await page.locator("#skipLink").press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
  await page.locator(".brand").click({ noWaitAfter: true });
  await expect(page.locator('[data-page="fretboard"]')).toBeVisible();
  await page.locator("#themeToggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await reload(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.locator("#themeToggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.locator("#stopAudio").click();
  await expect(page.locator("#studioToast")).toHaveText("Audio stopped.");
  await page.evaluate(() => { location.hash = "missing-section"; });
  await expect(page).toHaveURL(/#fretboard$/);
  await errorMessage(page, "does not exist");
});

test("theme toggle: action icons and accessible labels follow saved themes and custom colors", async ({ page }) => {
  const toggle = page.locator("#themeToggle");
  await expect(toggle).toHaveText("");
  await expect(toggle).toHaveAccessibleName("Switch to light theme");
  await expect(toggle).toHaveAttribute("title", "Switch to light theme");
  await expect(toggle.locator(".theme-icon-sun")).toBeVisible();
  await expect(toggle.locator(".theme-icon-moon")).toBeHidden();
  await toggle.focus();
  await toggle.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(toggle).toHaveAccessibleName("Switch to dark theme");
  await expect(toggle).toHaveAttribute("title", "Switch to dark theme");
  await expect(toggle.locator(".theme-icon-moon")).toBeVisible();
  await expect(toggle.locator(".theme-icon-sun")).toBeHidden();
  await reload(page);
  await expect(toggle).toHaveText("");
  await expect(toggle).toHaveAccessibleName("Switch to dark theme");
  await expect(toggle.locator(".theme-icon-moon")).toBeVisible();
  await page.locator("details").filter({ has: page.locator("#rows") }).locator("summary").click();
  await color(page, "#pageColor", "#111914");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(toggle).toHaveAccessibleName("Switch to light theme");
  await expect(toggle.locator(".theme-icon-sun")).toBeVisible();
  await expect(toggle.locator(".theme-icon-moon")).toBeHidden();
});

test("shared tuning: header drives every section, persists, and invalidates only fret questions", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("esguitar.tuner.v1", JSON.stringify({ tuning: "openG", reference: 442 })));
  await page.locator("#tuningSelect").selectOption("dadgad");
  await reload(page);
  await expect(page.locator('#tuningSelect option[value="dadgad"]')).toHaveText("DADGAD");
  await expect(page.locator("#tunerReference")).toHaveValue("442");
  await expect(page.getByLabel("Tuning (low to high)", { exact: true })).toHaveCount(1);
  for (const section of ["fretboard", "chords", "practice", "learn", "training", "tools", "care"]) {
    await go(page, section);
    await expect(page.locator(".appbar #tuningSelect")).toBeVisible();
    await expect(page.locator("#tuningSelect")).toHaveValue("dadgad");
  }
  await expect(page.locator("#referenceTones button")).toHaveText(["D2", "A2", "D3", "G3", "A3", "D4"]);
  await expect(page.locator("#diagramHelp")).toContainText("DADGAD tuning");
  await go(page, "training");
  await page.locator("#trainingMode").selectOption("fret");
  await page.evaluate(() => { Math.random = () => 0.2; });
  await page.locator("#newQuestion").click();
  await expect(page.locator("#trainingPrompt")).toContainText("String 2 (A3), fret 1");
  await page.locator("#tuningSelect").selectOption("openG");
  await expect(page.locator("#trainingAnswers button")).toHaveCount(0);
  await expect(page.locator("#replayQuestion")).toBeDisabled();
  await page.locator("#newQuestion").click();
  await expect(page.locator("#trainingPrompt")).toContainText("String 2 (B3), fret 1");
  await page.locator('[data-answer="0"]').click();
  await expect(page.locator("#trainingFeedback")).toContainText("That's it.");
  await page.locator("#trainingMode").selectOption("interval");
  await page.locator("#newQuestion").click();
  await page.locator("#tuningSelect").selectOption("dropD");
  await expect(page.locator("#replayQuestion")).toBeEnabled();
  await reload(page);
  await expect(page.locator("#tuningSelect")).toHaveValue("dropD");
  await expect(page.locator("#referenceTones button").first()).toHaveText("D2");
  await expect(page.locator("#tunerReference")).toHaveValue("442");
});

for (const width of [375, 959, 1440]) {
  test(`light theme: bright panels and readable toolbar labels at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const darkPanel = await page.locator(".controls").evaluate(el => getComputedStyle(el).backgroundColor);
    await page.locator("#themeToggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    for (const section of ["fretboard", "chords", "practice", "learn", "training", "tools", "care"]) {
      await go(page, section);
      const panels = await page.locator("[data-page]:visible .card:not(.board-card):visible").evaluateAll(elements =>
        elements.map(el => getComputedStyle(el).backgroundColor));
      expect(panels.length, `${section}: visible panels`).toBeGreaterThan(0);
      for (const background of panels) {
        expect(relativeLuminance(background), `${section}: light panel luminance`).toBeGreaterThan(0.9);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    }
    await go(page, "fretboard");
    const labels = await page.locator(".appbar-tuning, .controls .ctl-label")
      .evaluateAll(elements => elements.map(el => ({
        text: el.textContent.trim(),
        foreground: getComputedStyle(el).color,
        background: getComputedStyle(el.closest(".card") || document.body).backgroundColor
      })));
    for (const label of labels) {
      const contrast = (relativeLuminance(label.background) + 0.05) / (relativeLuminance(label.foreground) + 0.05);
      expect(contrast, `${label.text}: text contrast`).toBeGreaterThanOrEqual(4.5);
    }
    await page.locator("#themeToggle").click();
    await expect(page.locator(".controls")).toHaveCSS("background-color", darkPanel);
  });
}

test("light theme: custom page colors keep bright panels after reload", async ({ page }) => {
  await page.locator("details").filter({ has: page.locator("#rows") }).locator("summary").click();
  for (const pageColor of ["#eeeeee", "#f4e3c9"]) {
    await color(page, "#pageColor", pageColor);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const panel = await page.locator(".controls").evaluate(el => getComputedStyle(el).backgroundColor);
    const background = await page.locator("body").evaluate(el => getComputedStyle(el).backgroundColor);
    expect(relativeLuminance(panel)).toBeGreaterThan(relativeLuminance(background));
    await reload(page);
    await expect(page.locator("#pageColor")).toHaveValue(pageColor);
    await expect(page.locator(".controls")).toHaveCSS("background-color", panel);
  }
});

for (const [tuning, open] of Object.entries(tunings)) {
  test(`fretboard: click every position in ${tuning} and verify the actual pitch`, async ({ page }) => {
    await page.locator("#tuningSelect").selectOption(tuning);
    await expect(page.locator("#board .note-badge")).toHaveCount(150);
    await page.locator("#btnSound").click();
    await page.locator('[data-note-id="s0_f0"]').click();
    expect((await playback(page)).notes).toEqual([open[0]]);
    await page.locator("#btnSound").click();
    for (let string = 0; string < 6; string++) {
      for (let fret = 0; fret <= 24; fret++) {
        const note = page.locator(`[data-note-id="s${string}_f${fret}"]`);
        await expect(note).toHaveAttribute("data-pc", String(mod(open[string] + fret)));
        await note.click();
        const frequency = (440 * 2 ** ((open[string] + fret - 69) / 12)).toFixed(1);
        await expect(page.locator("#noteInfo")).toContainText(
          `${midiName(open[string] + fret)} | string ${string + 1}, fret ${fret} | ${frequency} Hz`);
      }
    }
    await reload(page);
    await expect(page.locator("#tuningSelect")).toHaveValue(tuning);
  });
}

test("fretboard: default note highlight, saved custom color and reset", async ({ page }) => {
  await expect(page.locator("#activeColor")).toHaveValue("#3d422e");
  await page.locator("#btnNatural").click();
  await expect(page.locator('#board .note-badge[data-pc="4"]').first())
    .toHaveCSS("background-color", "rgb(61, 66, 46)");
  await color(page, "#activeColor", "#abcdef");
  await reload(page);
  await expect(page.locator("#activeColor")).toHaveValue("#abcdef");
  await page.locator("#btnReset").click({ noWaitAfter: true });
  await expect(page.locator("#activeColor")).toHaveValue("#3d422e");
  await page.locator("#btnNatural").click();
  await expect(page.locator('#board .note-badge[data-pc="4"]').first())
    .toHaveCSS("background-color", "rgb(61, 66, 46)");
});

for (const width of [320, 687, 959, 1440]) {
  test(`fretboard: explorer layout stays fixed across modes at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.locator("#rootNote").selectOption("10");
    const measure = () => page.locator(".explorer-controls").evaluate(group => {
      const elements = {
        group, row: group.closest(".ctl-row"), labels: group.closest(".ctl-row").nextElementSibling,
        root: group.querySelector("#rootNote"), type: group.querySelector("#explorerType"),
        definition: group.querySelector("#explorerDef"), clear: group.querySelector("#btnClearExplorer")
      };
      return Object.fromEntries(Object.entries(elements).map(([name, element]) => {
        const rect = element.getBoundingClientRect();
        return [name, { x: rect.x + scrollX, y: rect.y + scrollY, width: rect.width, height: rect.height }];
      }));
    });
    const initial = await measure();
    expect(initial.root.y).toBeCloseTo(initial.type.y, 1);
    expect(initial.definition.y).toBeGreaterThan(initial.root.y + initial.root.height);
    expect(initial.definition.y).toBeCloseTo(initial.clear.y, 1);
    expect(initial.definition.x).toBeCloseTo(initial.root.x, 1);
    expect(initial.clear.x + initial.clear.width).toBeCloseTo(initial.type.x + initial.type.width, 1);
    for (const mode of ["scale", "chord", "noteOnly", "none"]) {
      await page.locator("#explorerType").selectOption(mode);
      const hasDefinition = mode === "scale" || mode === "chord";
      if (hasDefinition) {
        await expect(page.locator("#explorerDef")).toBeVisible();
        await expect(page.locator("#explorerDef")).toBeEnabled();
        await page.locator("#explorerDef").selectOption(mode === "scale" ? "naturalMinor" : "sus4");
      } else {
        await expect(page.locator("#explorerDef")).toBeHidden();
        await expect(page.locator("#explorerDef")).toBeDisabled();
      }
      const current = await measure();
      for (const name of Object.keys(initial)) {
        for (const property of ["x", "y", "width", "height"]) {
          expect(Math.abs(current[name][property] - initial[name][property]), `${mode}: ${name}.${property}`).toBeLessThanOrEqual(0.5);
        }
      }
      await page.locator("#explorerType").focus();
      await page.keyboard.press("Tab");
      await expect(page.locator(hasDefinition ? "#explorerDef" : "#btnClearExplorer")).toBeFocused();
    }
    await page.locator("#explorerType").selectOption("scale");
    await page.locator("#btnClearExplorer").click();
    await expect(page.locator("#explorerType")).toHaveValue("none");
    await expect(page.locator("#explorerDef")).toBeHidden();
    expect((await measure()).clear).toEqual(initial.clear);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  });
}

test("fretboard: explorer keeps inactive notes white and playable in both themes", async ({ page }) => {
  await color(page, "#activeColor", "#1f5c82");
  await page.locator("#rootNote").selectOption("0");
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.locator("#themeToggle").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    for (const [mode, definition, pitches] of [
      ["noteOnly", null, [0]],
      ["scale", "major", scales.major[0]],
      ["chord", "minor", chords.minor[1]]
    ]) {
      await page.locator("#explorerType").selectOption(mode);
      if (definition) await page.locator("#explorerDef").selectOption(definition);
      await expect(page.locator("#board .note-badge:visible")).toHaveCount(150);
      const notes = await page.locator("#board .note-badge").evaluateAll(buttons => buttons.map(button => {
        const style = getComputedStyle(button);
        return {
          pitch: Number(button.dataset.pc), background: style.backgroundColor,
          foreground: style.color, opacity: style.opacity
        };
      }));
      for (const note of notes) {
        const active = pitches.includes(note.pitch);
        expect(note.background, `${theme}/${mode}/${note.pitch}`).toBe(
          active ? "rgb(31, 92, 130)" : "rgb(255, 255, 255)");
        if (!active) {
          expect(note.opacity).toBe("1");
          const contrast = (relativeLuminance(note.background) + 0.05) / (relativeLuminance(note.foreground) + 0.05);
          expect(contrast).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  }
  await page.locator("#btnSound").click();
  await page.locator('[data-note-id="s0_f1"]').click();
  await expect(page.locator("#noteInfo")).toContainText("F4");
  expect((await playback(page)).notes).toEqual([65]);
});

test("fretboard: display modes, keyboard selection and chord-finder handoff", async ({ page }) => {
  for (const id of ["btnNatural", "btnSharp", "btnColorful", "btnSelectNotes"]) {
    await page.locator(`#${id}`).click();
    await expect(page.locator(`#${id}`)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#board .note-badge")).toHaveCount(150);
  }
  const selected = ["s4_f3", "s5_f0", "s3_f5"];
  await page.locator(`[data-note-id="${selected[0]}"]`).dblclick();
  await page.locator(`[data-note-id="${selected[1]}"]`).press("Enter");
  await page.locator(`[data-note-id="${selected[2]}"]`).press("Space");
  await expect(page.locator("#board [aria-pressed=true]")).toHaveCount(3);
  await expect(page.locator("#intervalSummary")).toHaveText("3 positions selected, 3 different pitches.");
  await page.locator("#identifySelected").click({ noWaitAfter: true });
  await expect(page.locator('[data-page="tools"]')).toBeVisible();
  await expect(page.locator("#finderNotes .active")).toHaveCount(3);
  await page.locator("#chordMatches").getByRole("button", { name: "C", exact: true }).click({ noWaitAfter: true });
  await expect(page.locator("#harmonyTitle")).toHaveText("C");
});

test("fretboard: all range choices, rotation, labels and root emphasis", async ({ page }) => {
  await page.locator("#btnRange1").click();
  await expect(page.locator("#board .note-badge")).toHaveCount(78);
  await page.locator("#btnRange2").click();
  await expect(page.locator("#board .note-badge")).toHaveCount(150);
  await page.locator("#btnRangeCustom").click();
  for (let fret = 0; fret <= 24; fret++) {
    await page.locator("#fretStartSel").selectOption("0");
    await page.locator("#fretEndSel").selectOption(String(fret));
    await expect(page.locator("#board .note-badge")).toHaveCount((fret + 1) * 6);
  }
  for (let fret = 1; fret <= 24; fret++) {
    await page.locator("#fretStartSel").selectOption(String(fret));
    await page.locator("#fretEndSel").selectOption(String(fret));
    await expect(page.locator("#board .note-badge")).toHaveCount(12);
    await expect(page.locator('[data-note-id="s0_f0"]')).toBeVisible();
  }
  await page.locator("#fretStartSel").selectOption("5");
  await page.locator("#fretEndSel").selectOption("12");
  await page.locator("#btnRotate").click();
  await expect(page.locator("#btnRotate")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#btnFit").click();
  await expect(page.locator("#btnFit")).not.toHaveAttribute("aria-pressed");
  await expect(page.locator("#btnFit")).not.toHaveClass(/\bactive\b/);
  const helpAboveBoard = await page.evaluate(() => {
    const help = document.getElementById("boardHelp").getBoundingClientRect();
    const board = document.getElementById("board").getBoundingClientRect();
    return help.bottom <= board.top + 1;
  });
  expect(helpAboveBoard).toBe(true);
  const dimensions = await page.locator("#board").evaluate(board => {
    const table = board.querySelector("table").getBoundingClientRect();
    return { visual: table.width, available: board.clientWidth, overflow: board.scrollWidth - board.clientWidth };
  });
  expect(dimensions.visual).toBeLessThanOrEqual(dimensions.available + 1);
  expect(dimensions.overflow).toBeLessThanOrEqual(1);
  await page.locator("#explorerType").selectOption("noteOnly");
  await page.locator("#rootNote").selectOption("0");
  await page.locator("#btnLabelDegrees").click();
  await expect(page.locator('#board .note-badge[data-pc="0"]').first()).toHaveText("R");
  await page.locator("#btnRootEmph").click();
  await expect(page.locator("#board .note-badge.is-root").first()).toBeVisible();
  await page.locator("#btnLabelNames").click();
  await expect(page.locator('#board .note-badge[data-pc="0"]').first()).toHaveText("C");
  await page.locator("#explorerType").selectOption("scale");
  await page.locator("#explorerDef").selectOption("dorian");
  await page.locator("#rootNote").selectOption("2");
  await page.locator("#viewInLibrary").click({ noWaitAfter: true });
  await expect(page.locator('[data-page="chords"]')).toBeVisible();
  await expect(page.locator("#harmonyTitle")).toHaveText("D Dorian");
  await go(page, "fretboard");
  await page.locator("#explorerType").selectOption("chord");
  await page.locator("#explorerDef").selectOption("maj7");
  await page.locator("#rootNote").selectOption("0");
  await page.locator("#viewInLibrary").click({ noWaitAfter: true });
  await expect(page.locator("#harmonyTitle")).toHaveText("Cmaj7");
  await go(page, "fretboard");
  await page.locator("#btnClearExplorer").click();
  await expect(page.locator("#explorerType")).toHaveValue("none");
  await expect(page.locator("#viewInLibrary")).toBeHidden();
});

test("fretboard: each color editor, note-order button and drag handle", async ({ page }) => {
  await page.locator("details").filter({ has: page.locator("#rows") }).locator("summary").click();
  await color(page, "#activeColor", "#c08040");
  await color(page, "#pageColor", "#eeeeee");
  await color(page, "#boardColor", "#987654");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await page.locator("html").evaluate(el => el.style.getPropertyValue("--wood"))).toBe("#987654".toUpperCase());
  for (let index = 0; index < 12; index++) {
    await color(page, `#rows .row:nth-child(${index + 1}) input[type=color]`, "#123456");
    const hex = page.locator("#rows .row").nth(index).locator(".hex");
    await expect(hex).toHaveValue("#123456");
    await hex.fill("#abc");
    await hex.press("Tab");
    await expect(hex).toHaveValue("#AABBCC");
  }
  const hex = page.locator("#rows .hex").first();
  await hex.fill("wrong");
  await hex.press("Tab");
  await errorMessage(page, "hex color");
  await expect(hex).toHaveValue("#AABBCC");
  const order = () => page.locator("#rows .note-name").allTextContents();
  for (const direction of [1, -1]) {
    for (let from = direction > 0 ? 0 : 11; direction > 0 ? from < 11 : from > 0; from += direction) {
      const expected = await order();
      const [moved] = expected.splice(from, 1);
      expected.splice(from + direction, 0, moved);
      await page.locator("#rows .row").nth(from).locator("button").nth(direction > 0 ? 1 : 0).click();
      expect(await order()).toEqual(expected);
    }
  }
  const expected = await order();
  expected.splice(2, 0, expected.shift());
  await page.locator("#rows .row").first().dragTo(page.locator("#rows .row").nth(2));
  expect(await order()).toEqual(expected);
  await expect(page.locator("#rows .row").first().locator("button").first()).toBeDisabled();
  await expect(page.locator("#rows .row").last().locator("button").last()).toBeDisabled();
});

test("fretboard: saved-view persistence, load, cancel/delete, validation and reset", async ({ page }) => {
  await expect(page.locator(".instrument-bar, #btnLeftHanded")).toHaveCount(0);
  await expect(page.locator(".fretboard-head .view-toggle #btnSound")).toBeVisible();
  await page.locator("#saveView").click();
  await errorMessage(page, "name before saving");
  await page.locator("#loadView").click();
  await errorMessage(page, "Choose a saved view");
  await page.locator("#deleteView").click();
  await errorMessage(page, "Choose a saved view");
  await page.locator("#tuningSelect").selectOption("dropD");
  await page.locator("#btnSound").click();
  await page.locator("#btnRange1").click();
  await page.locator("#explorerType").selectOption("scale");
  await page.locator("#explorerDef").selectOption("lydian");
  await page.locator("#rootNote").selectOption("2");
  await page.locator("#btnLabelDegrees").click();
  await page.locator("#btnRootEmph").click();
  await page.locator("#btnRotate").click();
  await page.locator("#presetName").fill("Audit view");
  await page.locator("#saveView").click();
  await page.locator("#btnReset").click({ noWaitAfter: true });
  await expect(page.locator("#tuningSelect")).toHaveValue("standard");
  await expect(page.locator("#referenceTones button").first()).toHaveText("E2");
  await expect(page.locator("#diagramHelp")).toContainText("Standard tuning");
  await expect(page.locator("#btnSound")).toHaveAttribute("aria-pressed", "false");
  await page.evaluate(() => {
    const instrument = JSON.parse(localStorage.getItem("esguitar.instrument.v1"));
    localStorage.setItem("esguitar.instrument.v1", JSON.stringify({ ...instrument, left: true }));
    const views = JSON.parse(localStorage.getItem("esguitar.views.v1"));
    views[0].left = true;
    views[0].showInactive = false;
    localStorage.setItem("esguitar.views.v1", JSON.stringify(views));
  });
  await reload(page);
  const positions = await page.locator("#board").evaluate(board => ({
    open: board.querySelector('[data-note-id="s0_f0"]').getBoundingClientRect().left,
    last: board.querySelector('[data-note-id="s0_f24"]').getBoundingClientRect().left
  }));
  expect(positions.open).toBeLessThan(positions.last);
  await page.locator("#savedViews").selectOption({ label: "Audit view" });
  await page.locator("#loadView").click();
  await expect(page.locator("#tuningSelect")).toHaveValue("dropD");
  await expect(page.locator("#referenceTones button").first()).toHaveText("D2");
  await expect(page.locator("#diagramHelp")).toContainText("Drop D tuning");
  await expect(page.locator("#rootNote")).toHaveValue("2");
  await expect(page.locator("#explorerDef")).toHaveValue("lydian");
  await expect(page.locator("#board .note-badge:visible")).toHaveCount(78);
  await expect(page.locator('#board .note-badge[data-pc="0"]').first()).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.locator("#board table")).not.toHaveClass(/left-handed/);
  await expect(page.locator("#board table")).toHaveCSS("direction", "ltr");
  for (const id of ["btnSound", "btnRange1", "btnLabelDegrees", "btnRootEmph", "btnRotate"]) {
    await expect(page.locator(`#${id}`)).toHaveAttribute("aria-pressed", "true");
  }
  page.once("dialog", dialog => dialog.dismiss());
  await page.locator("#deleteView").click();
  await expect(page.locator("#savedViews option")).toHaveCount(2);
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#deleteView").click();
  await expect(page.locator("#savedViews option")).toHaveCount(1);
  await page.locator("#btnReset").click({ noWaitAfter: true });
  await page.locator("#tuningSelect").selectOption("dropD");
  await page.locator('[data-note-id="s5_f0"]').click();
  await expect(page.locator("#noteInfo")).toContainText("D2");
  await page.locator("#btnReset").click({ noWaitAfter: true });
  await expect(page.locator("#noteInfo")).toContainText("Tap or click");
});

for (let root = 0; root < 12; root++) {
  test(`library: every chord, inversion, guitar-shape button and scale rooted on ${names[root]}`, async ({ page }) => {
    await go(page, "chords");
    await page.locator("#harmonyRoot").selectOption(String(root));
    for (const [id, [suffix, steps, formula]] of Object.entries(chords)) {
      await page.locator("#harmonyType").selectOption(id);
      await expect(page.locator("#harmonyTitle")).toHaveText(names[root] + suffix);
      await expect(page.locator("#harmonyFormula")).toHaveText(formula);
      expect(await page.locator("#harmonyNotes small").allTextContents()).toEqual(formula.split(" "));
      for (let inversion = 0; inversion < steps.length; inversion++) {
        await page.locator("#harmonyInversion").selectOption(String(inversion));
        await page.locator("#playHarmony").click();
        const expected = steps.map(step => 48 + root + step);
        for (let index = 0; index < inversion; index++) {
          let raised = expected.shift() + 12;
          while (raised <= expected.at(-1)) raised += 12;
          expected.push(raised);
        }
        expect((await playback(page)).notes).toEqual(expected);
      }
      for (const card of await page.locator("#chordDiagrams .diagram-card").all()) {
        const title = await card.locator("svg title").textContent();
        const frets = title.split("frets: ")[1].replace(/\.$/, "").split(", ");
        await card.getByRole("button").click();
        expect((await playback(page)).notes).toEqual(frets.flatMap((fret, index) =>
          fret === "muted" ? [] : [tunings.standard[5 - index] + Number(fret)]));
      }
    }
    await page.locator('[data-library-kind="scale"]').click();
    for (const [id, [steps, formula]] of Object.entries(scales)) {
      await page.locator("#harmonyType").selectOption(id);
      await expect(page.locator("#harmonyFormula")).toHaveText(formula);
      await expect(page.locator("#inversionField")).toBeHidden();
      await page.locator("#playHarmony").click();
      expect((await playback(page)).notes).toEqual([...steps, 12].map(step => 60 + root + step));
    }
    await page.locator("#exploreHarmony").click({ noWaitAfter: true });
    await expect(page.locator('[data-page="fretboard"]')).toBeVisible();
    await expect(page.locator("#rootNote")).toHaveValue(String(root));
    await expect(page.locator("#explorerDef")).toHaveValue("melodicMinor");
    await go(page, "chords");
    await page.locator('[data-library-kind="chord"]').click();
    await expect(page.locator("#inversionField")).toBeVisible();
  });
}

test("library: alternate tunings update diagrams and actual pitches without resetting inversions", async ({ page }) => {
  await go(page, "chords");
  await page.locator("#harmonyRoot").selectOption("7");
  await page.locator("#harmonyInversion").selectOption("1");
  for (const [tuning, open] of Object.entries(tunings).filter(([id]) => id !== "standard")) {
    await page.locator("#tuningSelect").selectOption(tuning);
    await expect(page.locator("#harmonyInversion")).toHaveValue("1");
    const cards = page.locator("#chordDiagrams .diagram-card");
    expect(await cards.count()).toBeGreaterThan(0);
    for (const card of await cards.all()) {
      expect(await card.locator('svg text[y="244"]').allTextContents()).toEqual([...open].reverse().map(midi => names[mod(midi)]));
      const title = await card.locator("svg title").textContent();
      const frets = title.split("frets: ")[1].replace(/\.$/, "").split(", ");
      await card.getByRole("button").click();
      const notes = (await playback(page)).notes;
      expect(notes).toEqual(frets.flatMap((fret, string) => fret === "muted" ? [] : [open[5 - string] + Number(fret)]));
      expect([...new Set(notes.map(mod))].sort((a, b) => a - b)).toEqual([2, 7, 11]);
    }
    await page.locator("#exploreHarmony").click({ noWaitAfter: true });
    await expect(page.locator("#tuningSelect")).toHaveValue(tuning);
    await expect(page.locator("#boardTuning")).toContainText([...open].reverse().map(midiName).join(" "));
    await go(page, "chords");
  }
});

test("fretboard: every explorer definition has context-correct degree labels", async ({ page }) => {
  await page.locator("#rootNote").selectOption("0");
  await page.locator("#btnLabelDegrees").click();
  for (const [kind, definitions] of [["scale", scales], ["chord", chords]]) {
    await page.locator("#explorerType").selectOption(kind);
    for (const [id, definition] of Object.entries(definitions)) {
      const steps = kind === "scale" ? definition[0] : definition[1];
      const formula = (kind === "scale" ? definition[1] : definition[2]).split(" ").map(label => label === "1" ? "R" : label);
      await page.locator("#explorerDef").selectOption(id);
      expect(await page.locator("#intervalChips small").allTextContents()).toEqual(
        [...steps].sort((a, b) => mod(a) - mod(b)).map(step => formula[steps.indexOf(step)]));
      const labels = await page.locator("#board .note-badge").evaluateAll(buttons =>
        buttons.map(button => ({ pitch: Number(button.dataset.pc), label: button.textContent })));
      for (const note of labels) {
        const index = steps.findIndex(step => mod(step) === note.pitch);
        const name = names[note.pitch] === flats[note.pitch] ? names[note.pitch] : names[note.pitch] + flats[note.pitch];
        expect(note.label).toBe(index < 0 ? name : formula[index]);
      }
      const special = {
        lydian: [6, "Augmented fourth"], dim: [6, "Diminished fifth"],
        dim7: [9, "Diminished seventh"], aug: [8, "Augmented fifth"], add9: [2, "Major ninth"]
      }[id];
      if (special) {
        await page.locator(`#board [data-pc="${special[0]}"]`).first().click();
        await expect(page.locator("#noteInfo")).toContainText(`${special[1]} from C`);
      }
    }
  }
});

test("practice: metronome controls, every meter/subdivision, limits and audio cleanup", async ({ page }) => {
  await go(page, "practice");
  await page.locator("#tempoDown").click();
  await expect(page.locator("#tempoReadout")).toHaveText("75");
  await page.locator("#tempoUp").click();
  await page.locator("#metroRange").press("Home");
  await expect(page.locator("#tempoReadout")).toHaveText("20");
  await expect(page.locator("#tempoDown")).toBeDisabled();
  await page.locator("#metroRange").press("End");
  await expect(page.locator("#tempoReadout")).toHaveText("300");
  await expect(page.locator("#tempoUp")).toBeDisabled();
  for (const value of ["", "19", "301", "80.5"]) {
    await page.locator("#metroBpm").fill(value);
    await page.locator("#metroStart").click();
    await errorMessage(page, "whole number");
    await expect(page.locator("#metroStart")).toHaveText("Start metronome");
  }
  await page.locator("#metroBpm").fill("300");
  await page.locator("#metroBpm").press("Tab");
  for (const beats of ["2", "3", "4", "5", "6", "7", "9", "12"]) {
    await page.locator("#metroBeats").selectOption(beats);
    await expect(page.locator("#beatDots span")).toHaveCount(Number(beats));
  }
  for (const subdivision of ["1", "2", "3", "4"]) {
    await page.locator("#metroSubdivision").selectOption(subdivision);
    await page.locator("#metroStart").click();
    await expect(page.locator("#metroStart")).toHaveText("Stop metronome");
    await expect.poll(() => page.evaluate(() => __audioCalls.filter(call => call.group === "metronome").length)).toBeGreaterThan(0);
    await page.locator("#metroStart").click();
  }
  await page.locator("#metroAccent").uncheck();
  await page.evaluate(() => { __audioCalls.length = 0; });
  await page.locator("#metroStart").click();
  await expect.poll(() => page.evaluate(() => __audioCalls.find(call => call.group === "metronome")?.frequency)).toBe(750);
  await go(page, "care");
  await go(page, "practice");
  await expect(page.locator("#metroStart")).toHaveText("Start metronome");
  await page.locator("#metroStart").click();
  await page.locator("#stopAudio").click();
  await expect(page.locator("#metroStart")).toHaveText("Start metronome");
});

test("practice: tap tempo, timer start/pause/resume/reset/completion and persistence", async ({ page }) => {
  await pauseClock(page);
  await reload(page);
  await go(page, "practice");
  for (let tap = 0; tap < 4; tap++) {
    await page.locator("#tapTempo").click();
    await page.clock.runFor(600);
  }
  await expect(page.locator("#tempoReadout")).toHaveText("100");
  await page.clock.runFor(4000);
  await page.locator("#tapTempo").click();
  await expect(page.locator("#metroStatus")).toContainText("Keep tapping");
  for (const value of ["0", "181", "1.5"]) {
    await page.locator("#timerMinutes").fill(value);
    await page.locator("#timerStart").click();
    await errorMessage(page, "Session length");
  }
  await page.locator("#timerMinutes").fill("1");
  await page.locator("#timerStart").click();
  await page.clock.runFor(2000);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("esguitar.timer.v1")).end - Date.now())).toBe(58000);
  await page.clock.runFor(250);
  await expect(page.locator("#timerDisplay")).toHaveText("00:58");
  await page.locator("#timerPause").click();
  await page.clock.runFor(5000);
  await expect(page.locator("#timerDisplay")).toHaveText("00:58");
  await page.locator("#timerStart").click();
  await go(page, "learn");
  await expect(page.locator("#timerBadge")).toBeVisible();
  await page.locator("#timerBadge").click({ noWaitAfter: true });
  await expect(page.locator('[data-page="practice"]')).toBeVisible();
  await reload(page);
  await expect(page.locator("#timerPause")).toBeEnabled();
  await page.clock.runFor(60000);
  await expect(page.locator("#timerStatus")).toContainText("Session complete");
  await expect(page.locator("#timerBadge")).toBeHidden();
  await page.locator("#timerReset").click();
  await expect(page.locator("#timerDisplay")).toHaveText("01:00");
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#clearPracticeHistory").click();
});

test("practice: every exercise, applying/saving targets, validation and reset isolation", async ({ page }) => {
  await go(page, "practice");
  const exercises = await page.locator("#exerciseSelect option").evaluateAll(options => options.map(option => option.value));
  for (const exercise of exercises) {
    await page.locator("#exerciseSelect").selectOption(exercise);
    await expect(page.locator("#exerciseSteps li")).toHaveCount(3);
    await page.locator("#startBpm").fill("65");
    await page.locator("#targetBpm").fill("95");
    await page.locator("#applyPracticeTempo").click();
    await expect(page.locator("#tempoReadout")).toHaveText("65");
    await page.locator("#savePracticeTarget").click();
    await expect(page.locator("#practiceProgress")).toContainText("Target: 95 BPM");
  }
  await page.locator("#targetBpm").fill("40");
  await page.locator("#savePracticeTarget").click();
  await errorMessage(page, "at least your starting tempo");
  await reload(page);
  await expect(page.locator("#startBpm")).toHaveValue("65");
  await expect(page.locator("#targetBpm")).toHaveValue("95");
  await go(page, "fretboard");
  await page.locator("#btnReset").click({ noWaitAfter: true });
  await go(page, "practice");
  await expect(page.locator("#tempoReadout")).toHaveText("65");
  await expect(page.locator("#targetBpm")).toHaveValue("95");
});

test("learning hub: all filters, lessons, practiced toggles and every lesson action", async ({ page }) => {
  await go(page, "learn");
  const lessons = await page.locator("[data-lesson]").evaluateAll(buttons => buttons.map(button => button.dataset.lesson));
  expect(lessons).toHaveLength(14);
  for (const topic of ["Foundations", "Rhythm", "Technique", "Theory", "all"]) {
    await page.locator("#lessonCategory").selectOption(topic);
    for (const level of ["Beginner", "Intermediate", "all"]) {
      await page.locator("#lessonLevel").selectOption(level);
      for (const text of await page.locator("#lessonGrid .tag").allTextContents()) {
        if (topic !== "all") expect(text).toContain(topic);
        if (level !== "all") expect(text).toContain(level);
      }
    }
  }
  await page.locator("#lessonSearch").fill("no-such-lesson-123");
  await expect(page.locator("#lessonGrid")).toContainText("No lessons match");
  await page.locator("#lessonSearch").fill(" octave ");
  await expect(page.locator("[data-lesson]").first()).toBeVisible();
  await page.locator("#lessonSearch").fill("");
  const destinations = {
    neck: "fretboard", posture: "practice", tuning: "tools", "open-chords": "chords",
    changes: "practice", strumming: "practice", accents: "training", fingerstyle: "practice",
    picking: "practice", intervals: "training", scales: "fretboard", improvising: "fretboard",
    "chord-building": "tools", fifths: "tools"
  };
  for (const lesson of lessons) {
    await page.locator(`[data-lesson="${lesson}"]`).click();
    await expect(page.locator("#lessonBody .reading-list li")).toHaveCount(3);
    await page.locator("#markLesson").click();
    await expect(page.locator("#markLesson")).toHaveAttribute("aria-pressed", "true");
    await page.locator("#markLesson").click();
    await expect(page.locator("#markLesson")).toHaveAttribute("aria-pressed", "false");
    await page.locator("#lessonAction").click({ noWaitAfter: true });
    await expect(page.locator(`[data-page="${destinations[lesson]}"]`)).toBeVisible();
    await go(page, "learn");
    await page.locator("#closeLesson").click();
  }
  await page.locator('[data-lesson="neck"]').click();
  await page.locator("#markLesson").click();
  await reload(page);
  await expect(page.locator("#lessonCount")).toContainText("1 marked practiced");
  await expect(page.locator('[data-lesson="neck"]')).toHaveText("Revisit lesson");
});

test("training: both difficulty sets, all interval/chord/note answers and wrong-answer feedback", async ({ page }) => {
  await go(page, "training");
  for (const mode of ["interval", "chord", "note"]) {
    await page.locator("#trainingMode").selectOption(mode);
    await page.locator("#trainingLevel").selectOption("beginner");
    await page.locator("#newQuestion").click();
    await expect(page.locator("#trainingAnswers button")).toHaveCount(mode === "interval" ? 5 : mode === "chord" ? 4 : 7);
    await page.locator("#replayQuestion").click();
    await playback(page);
    if (mode === "note") {
      await page.locator("#trainingReference").click();
      expect((await playback(page)).notes).toEqual([69]);
    }
    await page.locator("#trainingLevel").selectOption("all");
    const choices = mode === "interval" ? Array.from({ length: 13 }, (_, index) => String(index))
      : mode === "chord" ? Object.keys(chords) : Array.from({ length: 12 }, (_, index) => String(index));
    for (let index = 0; index < choices.length; index++) {
      await page.evaluate(value => { Math.random = () => value; }, (index + 0.1) / choices.length);
      await page.locator("#newQuestion").click();
      await page.locator(`[data-answer="${choices[index]}"]`).click();
      await expect(page.locator("#trainingFeedback")).toContainText("That's it.");
      await expect(page.locator("#trainingAnswers button:enabled")).toHaveCount(0);
    }
    await page.evaluate(() => { Math.random = () => 0; });
    await page.locator("#newQuestion").click();
    await page.locator("#trainingAnswers button").last().click();
    await expect(page.locator("#trainingFeedback")).toContainText("Not quite.");
    await expect(page.locator("#trainingAnswers .answer-correct")).toHaveCount(1);
  }
  await page.locator("#practiceMissed").click();
  await expect(page.locator("#practiceMissed")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#practiceMissed").click();
  await expect(page.locator("#practiceMissed")).toHaveAttribute("aria-pressed", "false");
  page.once("dialog", dialog => dialog.accept());
  await page.locator("#resetTraining").click();
  await reload(page);
  await page.locator("#trainingMode").selectOption("note");
  await expect(page.locator("#trainingScore")).toHaveText("0 correct / 0 answered");
});

test("training: every tuning and difficulty in the fretboard quiz", async ({ page }) => {
  await go(page, "training");
  await page.locator("#trainingMode").selectOption("fret");
  for (const [tuning, pitches] of Object.entries(tunings)) {
    await page.locator("#tuningSelect").selectOption(tuning);
    for (const level of ["beginner", "all"]) {
      await page.locator("#trainingLevel").selectOption(level);
      for (let string = 0; string < 6; string++) {
        const value = (string + 0.1) / 6;
        await page.evaluate(next => { Math.random = () => next; }, value);
        await page.locator("#newQuestion").click();
        const fret = Math.floor(value * (level === "all" ? 13 : 6));
        await expect(page.locator("#trainingPrompt")).toContainText(`String ${string + 1} (${midiName(pitches[string])}), fret ${fret}`);
        await page.locator(`[data-answer="${mod(pitches[string] + fret)}"]`).click();
        await expect(page.locator("#trainingFeedback")).toContainText("That's it.");
      }
    }
  }
});

test("training: rhythm count-in, partial taps, keyboard taps, scoring, replay and cancellation", async ({ page }) => {
  await pauseClock(page);
  await reload(page);
  await go(page, "training");
  await page.locator("#trainingMode").selectOption("rhythm");
  await page.locator("#rhythmBpm").fill("60");
  await page.locator("#rhythmBpm").press("Tab");
  await page.evaluate(() => { Math.random = () => 0; });
  await page.locator("#newQuestion").click();
  await expect(page.locator("#rhythmTap")).toBeDisabled();
  await page.clock.runFor(8000);
  await expect(page.locator("#rhythmTap")).toBeEnabled();
  await page.locator("#rhythmCheck").click();
  await expect(page.locator("#trainingFeedback")).toContainText("needs 4 taps");
  for (let index = 0; index < 4; index++) {
    await page.locator("#rhythmTap").press("Space");
    if (index < 3) await page.clock.runFor(1000);
  }
  await expect(page.locator("#trainingFeedback")).toContainText("100% timing score");
  await expect(page.locator("#trainingScore")).toHaveText("100% rhythm average / 1 rounds");
  await page.locator("#rhythmReset").click();
  await expect(page.locator("#rhythmPatternDisplay")).toBeEmpty();
  await page.locator("#stopAudio").click();
  await page.clock.runFor(8000);
  await expect(page.locator("#rhythmTap")).toBeDisabled();
  await page.locator("#replayQuestion").click();
  await go(page, "care");
  await page.clock.runFor(8000);
  await go(page, "training");
  await expect(page.locator("#rhythmTap")).toBeDisabled();
});

test("tools: jump links scroll to and focus each tool without changing route or stopping playback", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await go(page, "tools");
  await page.locator("#progressionPlay").click();
  await expect(page.locator("#progressionPlay")).toHaveText("Stop progression");
  const jumps = [
    ["jumpTuner", "tunerHeading"],
    ["jumpTransposer", "transposerHeading"],
    ["jumpCircle", "circleHeading"],
    ["jumpFinder", "finderHeading"],
    ["jumpProgression", "progressionHeading"]
  ];
  for (const [buttonId, headingId] of jumps) {
    await page.locator(`#${buttonId}`).click();
    await expect(page).toHaveURL(/#tools$/);
    await expect(page.locator(`#${headingId}`)).toBeFocused();
    await expect(page.locator("#studioToast")).toBeHidden();
    const visible = await page.locator(`#${headingId}`).evaluate(heading => {
      const sidebar = document.querySelector(".sidebar");
      const topLimit = sidebar && getComputedStyle(sidebar).position === "sticky"
        ? sidebar.getBoundingClientRect().bottom : 0;
      return heading.getBoundingClientRect().top >= topLimit - 1;
    });
    expect(visible, `${headingId} visible below sticky navigation`).toBe(true);
  }
  await expect(page.locator("#progressionPlay")).toHaveText("Stop progression");
  await page.locator("#progressionPlay").click();
});

test("tools: every tuning, tuner target and reference-tone button with calibration", async ({ page }) => {
  await go(page, "tools");
  for (const [tuning, open] of Object.entries(tunings)) {
    await page.locator("#tuningSelect").selectOption(tuning);
    for (const target of ["auto", "0", "1", "2", "3", "4", "5"]) {
      await page.locator("#tunerTarget").selectOption(target);
      await expect(page.locator("#tunerTarget")).toHaveValue(target);
    }
    for (const reference of [430, 440, 450]) {
      await page.locator("#tunerReference").fill(String(reference));
      await page.locator("#tunerReference").press("Tab");
      for (let string = 0; string < 6; string++) {
        await page.locator("#referenceTones button").nth(string).click();
        const call = await playback(page);
        expect(call.notes).toEqual([open[5 - string]]);
        expect(call.options.reference).toBe(reference);
      }
    }
  }
  await page.locator("#tunerReference").fill("429");
  await page.locator("#referenceTones button").first().click();
  await errorMessage(page, "A4 reference");
});

test("tools: microphone permission errors recover and synthetic pitch stops cleanly", async ({ page }) => {
  await go(page, "tools");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: undefined });
  });
  await page.locator("#tunerStart").click();
  await errorMessage(page, "secure context");
  await expect(page.locator("#tunerStart")).toBeEnabled();
  await expect(page.locator("#tunerStop")).toBeDisabled();
  for (const name of ["NotAllowedError", "NotFoundError", "NotReadableError"]) {
    await page.evaluate(errorName => {
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true, value: { getUserMedia: async () => { throw new DOMException("Test microphone error", errorName); } }
      });
    }, name);
    await page.locator("#tunerStart").click();
    await errorMessage(page, name === "NotAllowedError" ? "denied" : name === "NotFoundError" ? "No microphone" : "in use");
    await expect(page.locator("#tunerStart")).toBeEnabled();
    await expect(page.locator("#tunerStop")).toBeDisabled();
  }
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const audio = GuitarStudio.audio.context;
      const destination = audio.createMediaStreamDestination();
      const oscillator = audio.createOscillator();
      oscillator.frequency.value = 110;
      oscillator.connect(destination);
      oscillator.start();
      globalThis.__microphone = { stream: destination.stream, oscillator };
      return destination.stream;
    };
  });
  await page.locator("#tunerStart").click();
  await expect(page.locator("#tunerNote")).toHaveText("A2");
  await expect(page.locator("#tunerStatus")).toContainText("In tune");
  await page.locator("#tunerStop").click();
  expect(await page.evaluate(() => __microphone.stream.getTracks().every(track => track.readyState === "ended"))).toBe(true);
  await page.evaluate(() => __microphone.oscillator.stop());
});

test("tools: a canceled microphone request cannot stop a later request", async ({ page }) => {
  await go(page, "tools");
  await page.evaluate(() => {
    globalThis.__microphoneRequests = [];
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: () => new Promise((resolve, reject) => __microphoneRequests.push({ resolve, reject })) }
    });
  });
  await page.locator("#tunerStart").click();
  await expect.poll(() => page.evaluate(() => __microphoneRequests.length)).toBe(1);
  await page.locator("#tunerStop").click();
  await page.locator("#tunerStart").click();
  await expect.poll(() => page.evaluate(() => __microphoneRequests.length)).toBe(2);
  await page.evaluate(() => __microphoneRequests[0].reject(new DOMException("Canceled request", "NotAllowedError")));
  await expect(page.locator("#tunerStart")).toBeDisabled();
  await expect(page.locator("#tunerStop")).toBeEnabled();
  await expect(page.locator("#tunerStatus")).toHaveText("Waiting for microphone permission...");
  await page.locator("#tunerStop").click();
});

test("tools: hiding the page cancels pending microphone permission", async ({ page }) => {
  await go(page, "tools");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true, value: { getUserMedia: () => new Promise(resolve => { globalThis.__resolveMicrophone = resolve; }) }
    });
  });
  await page.locator("#tunerStart").click();
  await expect.poll(() => page.evaluate(() => typeof __resolveMicrophone)).toBe("function");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
    const stream = GuitarStudio.audio.context.createMediaStreamDestination().stream;
    globalThis.__pendingStream = stream;
    __resolveMicrophone(stream);
  });
  await expect(page.locator("#tunerStart")).toBeEnabled();
  await expect(page.locator("#tunerStop")).toBeDisabled();
  expect(await page.evaluate(() => __pendingStream.getTracks().every(track => track.readyState === "ended"))).toBe(true);
});

test("tools: transposition, every capo fret, flats, slash chords, copy and invalidation", async ({ page }) => {
  await go(page, "tools");
  await page.locator("#transposeText").fill("C/G | Dm7, Fmaj7");
  await page.locator("#transposeFrom").selectOption("0");
  await page.locator("#transposeTo").selectOption("2");
  await page.locator("#transposeRun").click();
  await expect(page.locator("#transposeResult")).toHaveText("D/A | Em7, Gmaj7");
  for (let fret = 0; fret <= 12; fret++) {
    await page.locator("#capoFret").fill(String(fret));
    await page.locator("#transposeRun").click();
    await expect(page.locator("#capoResult")).toHaveText(
      `${names[mod(2 - fret)]}/${names[mod(9 - fret)]} | ${names[mod(4 - fret)]}m7, ${names[mod(7 - fret)]}maj7`);
  }
  await page.locator("#transposeFlats").check();
  await page.locator("#capoFret").fill("3");
  await page.locator("#transposeRun").click();
  await expect(page.locator("#capoResult")).toHaveText("B/Gb | Dbm7, Emaj7");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true, value: { writeText: async value => { globalThis.__copiedChords = value; } }
    });
  });
  await page.locator("#copyTranspose").click();
  expect(await page.evaluate(() => __copiedChords)).toBe("D/A | Em7, Gmaj7");
  await page.locator("#copyCapo").click();
  expect(await page.evaluate(() => __copiedChords)).toBe("B/Gb | Dbm7, Emaj7");
  await page.locator("#transposeTo").selectOption("5");
  await expect(page.locator("#copyTranspose")).toBeEnabled();
  await expect(page.locator("#copyCapo")).toBeEnabled();
  await expect(page.locator("#transposeResult")).toHaveText("F/C | Gm7, Bbmaj7");
  await expect(page.locator("#capoResult")).toHaveText("D/A | Em7, Gmaj7");
  await page.locator("#transposeText").fill("Cbanana");
  await expect(page.locator("#transposeResult")).toBeEmpty();
  await expect(page.locator("#capoResult")).toBeEmpty();
  await expect(page.locator("#copyTranspose")).toBeDisabled();
  await expect(page.locator("#copyCapo")).toBeDisabled();
  await page.locator("#transposeRun").click();
  await errorMessage(page, "Unsupported chord");
  await expect(page.locator("#transposeResult")).toBeEmpty();
  await expect(page.locator("#copyTranspose")).toBeDisabled();
});

test("tools: every circle key and diatonic-chord link in both key families", async ({ page }) => {
  test.setTimeout(180000);
  await go(page, "tools");
  const circle = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];
  for (const mode of ["major", "minor"]) {
    await page.locator("#circleMode").selectOption(mode);
    for (const pitch of circle) {
      await page.locator(`#fifthsCircle [data-base="${pitch}"]`).click();
      const tonic = mod(pitch + (mode === "minor" ? 9 : 0));
      await expect(page.locator("#circleSummary")).toContainText(`${names[tonic]} ${mode}`);
      const steps = mode === "major" ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10];
      const qualities = mode === "major" ? ["major", "minor", "minor", "major", "major", "minor", "dim"]
        : ["minor", "dim", "major", "minor", "minor", "major", "major"];
      for (let index = 0; index < 7; index++) {
        await page.locator("#diatonicChords button").nth(index).click({ noWaitAfter: true });
        await expect(page.locator("#harmonyTitle")).toHaveText(names[mod(tonic + steps[index])] + chords[qualities[index]][0]);
        await go(page, "tools");
      }
    }
  }
  await page.locator("#circleExplore").click({ noWaitAfter: true });
  await expect(page.locator('[data-page="fretboard"]')).toBeVisible();
  await expect(page.locator("#explorerDef")).toHaveValue("naturalMinor");
});

test("tools: every chord-finder note, exact/extended results and result links", async ({ page }) => {
  await go(page, "tools");
  await page.locator("#findChords").click();
  await errorMessage(page, "at least three");
  for (let pitch = 0; pitch < 12; pitch++) {
    await page.locator(`#finderNotes [data-note="${pitch}"]`).click();
    await expect(page.locator(`#finderNotes [data-note="${pitch}"]`)).toHaveAttribute("aria-pressed", "true");
    await page.locator(`#finderNotes [data-note="${pitch}"]`).click();
  }
  for (const pitch of [0, 4, 7]) await page.locator(`#finderNotes [data-note="${pitch}"]`).click();
  await page.locator("#findChords").click();
  await expect(page.locator("#chordMatches button")).toHaveText(["C"]);
  await page.locator("#finderExtensions").check();
  await page.locator("#findChords").click();
  await expect(page.locator("#chordMatches")).toContainText("Am7 (+1 tone)");
  await page.locator("#chordMatches button").last().click({ noWaitAfter: true });
  await expect(page.locator('[data-page="chords"]')).toBeVisible();
});

test("tools: every progression preset/mode/key, editing, persistence and playback", async ({ page }) => {
  await go(page, "tools");
  for (const mode of ["major", "minor"]) {
    await page.locator("#progressionMode").selectOption(mode);
    for (const preset of ["pop", "jazz", "blues"]) {
      await page.locator("#progressionPreset").selectOption(preset);
      await expect(page.locator("#progressionSlots select")).toHaveCount(preset === "pop" ? 4 : preset === "jazz" ? 3 : 12);
      if (preset === "blues") {
        await expect(page.locator('#progressionPreset option[value="blues"]')).not.toHaveText(/dominant/i);
        const quality = await page.locator("#progressionSlots select").first().inputValue();
        expect(quality).toBe(`0:${mode === "minor" ? "min7" : "dom7"}`);
      }
      for (let root = 0; root < 12; root++) {
        const before = await page.locator("#progressionSlots select").evaluateAll(selects => selects.map(select => select.value));
        const previousRoot = Number(await page.locator("#progressionRoot").inputValue());
        await page.locator("#progressionRoot").selectOption(String(root));
        expect(await page.locator("#progressionSlots select").evaluateAll(selects => selects.map(select => select.value))).toEqual(
          before.map(value => {
            const [pitch, quality] = value.split(":");
            return `${mod(Number(pitch) + root - previousRoot)}:${quality}`;
          }));
      }
      await page.locator("#progressionRoot").selectOption("0");
    }
  }
  await page.locator("#progressionPreset").selectOption("pop");
  await page.locator("#addProgressionChord").click();
  await expect(page.locator("#progressionSlots select")).toHaveCount(5);
  await page.locator("#progressionSlots select").first().selectOption("0:dom7");
  await page.locator("#progressionPreset").selectOption("jazz");
  await expect(page.locator("#progressionSlots select")).toHaveCount(3);
  await expect(page.locator("#undoProgression")).toBeVisible();
  await page.locator("#undoProgression").click();
  await expect(page.locator("#progressionPreset")).toHaveValue("pop");
  await expect(page.locator("#progressionSlots select")).toHaveCount(5);
  await expect(page.locator("#progressionSlots select").first()).toHaveValue("0:dom7");
  await expect(page.locator("#undoProgression")).toBeHidden();
  while (await page.locator("#progressionSlots select").count() > 1) {
    await page.locator("#progressionSlots .slot-remove").last().click();
  }
  await expect(page.locator("#progressionSlots .slot-remove")).toBeDisabled();
  await page.locator("#progressionTempo").fill("240");
  await page.locator("#progressionLoop").uncheck();
  await page.locator("#progressionPlay").click();
  await expect(page.locator("#progressionStatus")).toHaveText("Progression finished.");
  await page.locator("#progressionLoop").check();
  await page.locator("#progressionPlay").click();
  await expect(page.locator("#progressionPlay")).toHaveText("Stop progression");
  await page.locator("#progressionPlay").click();
  await reload(page);
  await expect(page.locator("#progressionSlots select")).toHaveCount(1);
  await expect(page.locator("#progressionSlots select")).toHaveValue("0:dom7");
  await expect(page.locator("#progressionTempo")).toHaveValue("240");
  await page.locator("#progressionPlay").click();
  await go(page, "care");
  await go(page, "tools");
  await expect(page.locator("#progressionPlay")).toHaveText("Play progression");
});

test("care: every guide, search result and saved checklist action", async ({ page }) => {
  await go(page, "care");
  await expect(page.locator("#careGuides details")).toHaveCount(8);
  for (const guide of await page.locator("#careGuides details").all()) {
    await guide.locator("summary").press("Enter");
    await expect(guide).toHaveAttribute("open", "");
    await expect(guide.locator("li")).toHaveCount(3);
    await guide.locator("summary").click();
    await expect(guide).not.toHaveAttribute("open", "");
  }
  await page.locator("#careSearch").fill(" STRINGS ");
  await expect(page.locator("#careGuides details").first()).toBeVisible();
  await page.locator("#careSearch").fill("no-such-guide-123");
  await expect(page.locator("#careCount")).toHaveText("0 guides");
  await expect(page.locator("#careGuides")).toContainText("No guides match");
  await page.locator("#careSearch").fill("");
  for (let index = 0; index < 4; index++) {
    await page.locator("#careChecklist button").nth(index).click();
    await expect(page.locator("#careChecklist button").nth(index)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#careChecklist button").nth(index)).toHaveText("Done today (undo)");
  }
  await reload(page);
  await expect(page.locator('#careChecklist button[aria-pressed="true"]')).toHaveCount(4);
  await expect(page.locator("#careChecklist")).toContainText("last done");
  await page.locator("#careChecklist button").first().click();
  await expect(page.locator("#careChecklist button").first()).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#careChecklist button").first()).toHaveText("Mark done");
  await expect(page.locator('#careChecklist button[aria-pressed="true"]')).toHaveCount(3);
});

test("storage: corrupt settings and failed saves are reported without false success", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("noteColorPicker.v4", "invalid-json"));
  await reload(page);
  await errorMessage(page, "could not be read");
  await expect(page.locator("#board .note-badge")).toHaveCount(150);
  await page.locator("#presetName").fill("Cannot save");
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Test storage limit", "QuotaExceededError"); };
  });
  await page.locator("#saveView").click();
  await errorMessage(page, "could not be saved");
  await expect(page.locator("#savedViews option")).toHaveCount(1);
  await page.locator("#exportData").click();
  await expect(page.locator("#studioToast")).toContainText("Saved data exported.");
  await page.locator("#importData").click();
  await page.locator("#importFile").setInputFiles({
    name: "es-guitar-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ app: "ES Guitar", version: 1, values: {} }))
  });
});

for (const width of [320, 375, 768, 1024, 1440]) {
  test(`responsive: every section fits a ${width}px viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await go(page, "practice");
    await page.locator("#timerStart").click();
    await expect(page.locator("#timerBadge")).toBeVisible();
    for (const section of ["fretboard", "chords", "practice", "learn", "training", "tools", "care"]) {
      await go(page, section);
      await expect(page.locator("#tuningSelect")).toBeVisible();
      const bounds = await page.locator(".appbar-instrument").evaluate(group => ({
        tuning: group.querySelector("select").getBoundingClientRect().toJSON(),
        stop: group.querySelector("button").getBoundingClientRect().toJSON()
      }));
      expect(bounds.tuning.right).toBeLessThanOrEqual(bounds.stop.left);
      expect(Math.abs(bounds.tuning.bottom - bounds.stop.bottom)).toBeLessThanOrEqual(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), section).toBeLessThanOrEqual(1);
    }
    await go(page, "fretboard");
    for (const range of ["btnRange2", "btnRange1"]) {
      await page.locator(`#${range}`).click();
      for (let rotated = 0; rotated < 2; rotated++) {
        await page.locator("#btnRotate").click();
        await page.locator("#btnFit").click();
        const bounds = await page.locator("#board").evaluate(board => {
          const table = board.querySelector("table").getBoundingClientRect();
          return { width: table.width, available: board.clientWidth, overflow: board.scrollWidth - board.clientWidth };
        });
        expect(bounds.width).toBeLessThanOrEqual(bounds.available + 1);
        expect(bounds.overflow).toBeLessThanOrEqual(1);
      }
    }
  });
}

test("touch: a real touchscreen tap selects and deselects a note", async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  try {
    const page = await context.newPage();
    await page.goto(home, { waitUntil: "domcontentloaded" });
    await page.locator("#btnRange1").click();
    const note = page.locator('[data-note-id="s0_f0"]');
    await note.tap();
    await expect(note).toHaveAttribute("aria-pressed", "true");
    await note.tap();
    await expect(note).toHaveAttribute("aria-pressed", "false");
  } finally {
    await context.close();
  }
});

test("coverage: every static button and form control has been exercised", async ({}, testInfo) => {
  const html = fs.readFileSync(path.join(__dirname, "..", "Code", "index.html"), "utf8");
  const controls = [...html.matchAll(/<(?:button|input|select|textarea)\b[^>]*\bid="([^"]+)"/g)].map(match => match[1]);
  const recorded = fs.readFileSync(path.join(testInfo.project.outputDir, "controls.jsonl"), "utf8");
  for (const line of recorded.trim().split("\n")) {
    for (const id of JSON.parse(line)) exercised.add(id);
  }
  expect(controls.filter(id => !exercised.has(id)), "Unexercised controls").toEqual([]);
  console.log(`Exercised all ${controls.length} static buttons and form controls.`);
});
