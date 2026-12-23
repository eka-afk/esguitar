# ES Guitar: UX, Workflow & Code Review

Reviewed: 2026-12-23.

This document summarizes a review of the current application code (`Code/index.html`, `Code/app.js`, `Code/js/*.js`), [BACKLOG.md](../../BACKLOG.md), and [tests/README.md](../../tests/README.md). The goal is to highlight weak areas and practical improvements so workflows are easier to follow and all content is clearer.

## What Already Works Well

- Zero-dependency local-first architecture with clear separation of music theory (`Code/js/music.js`), audio/pitch detection (`Code/js/audio.js`), shared UI/storage helpers (`Code/js/studio.js`), and section modules.
- Reliable audio and microphone cleanup when navigating between sections, stopping audio, or hiding the tab.
- Shared tuning selector in the header that syncs across the Fretboard, Chords & scales, Ear & rhythm fret quiz, and Tuner.
- Alternate-tuning chord voicings are already implemented via `tunedVoicing()` in `Code/js/music.js`.

---

## 1. Workflow & UX Friction Areas

### Too many entry points, no clear starting path
- **Where:** `Code/index.html`
- **Issue:** Seven sections expose many controls right away, especially on the Fretboard and Tools pages.
- **Improvement:** Add a lightweight "Start here" strip (e.g., *Learn a chord*, *Practice a change*, *Train my ear*) that reuses existing lessons and tools without adding a mandatory onboarding wizard.

### The `Tools` page stacks five separate apps in one long scroll
- **Where:** `Code/index.html`, `Code/js/tools.js`
- **Issue:** Tuner, Transposer, Circle of fifths, Chord finder, and Progression builder all live on one long page.
- **Improvement:** Add compact jump links at the top of `#tools` that scroll to and focus the chosen tool heading, especially helpful on narrow screens.

### Fretboard `Show notes` and `Explorer` silently fight each other
- **Where:** `Code/app.js`
- **Issue:** Picking a mode in `Show notes` clears `Explorer`, and picking a scale/chord in `Explorer` turns off `Show notes`. The UI presents them like independent rows, which can surprise new users.
- **Improvement:** Visually distinguish them as mutually exclusive modes or clarify how switching between them works.

### Inconsistent note-selection gesture & hidden explanation
- **Where:** `Code/app.js`, `Code/index.html`
- **Issue:** In `Select notes` mode, touch/pen uses a **single tap**, mouse uses a **double-click**, and keyboard uses **Space/Enter**. That is only explained in a small footnote below the fretboard card.
- **Improvement:** Surface the gesture hint right above or beside the fretboard where users first interact with it.

### One-way cross-links between Fretboard and `Chords & scales`
- **Where:** `Code/js/chords.js`, `Code/app.js`
- **Issue:** `Chords & scales` has **Open on fretboard ↗**, but the Fretboard has no reverse button (**View in library**) to jump straight to that chord/scale's formula, explanation, and diagrams.
- **Improvement:** Add a reverse link carrying root, kind, and definition back to `Chords & scales`.

### `Fit all` looks like a toggle, but isn't
- **Where:** `Code/index.html`, `Code/app.js`
- **Issue:** `#btnFit` has `aria-pressed="true"` and `.active`, yet clicking it only re-runs `fitBoard()`. It never turns off.
- **Improvement:** Either remove the toggle state (make it a plain action button) or give it a real second view state.

---

## 2. Content & Learning Clarity Issues

### Simplified note spelling hides key-correct names
- **Where:** `Code/js/music.js`
- **Issue:** Interval degrees preserve musical spelling (`#4`, `b5`, `#5`, `bb7`), but `noteName()` defaults to sharps everywhere. Keys like F major show `A#` instead of `Bb`, and C diminished 7 names its diminished seventh `A` instead of `Bbb`.
- **Improvement:** Add key-appropriate note spelling for scale and chord learning views while keeping simple enharmonic labels where no key is selected.

### Scale mode in `Chords & scales` is text + audio only
- **Where:** `Code/js/chords.js`
- **Issue:** Chords display playable SVG diagrams, while scales hide the diagram area completely.
- **Improvement:** Add a well-checked set of standard-tuning scale-position diagrams with fingerings, clearly stating the tuning and linking to the matching fretboard range.

### Inversion playback vs. displayed chord shapes mismatch
- **Where:** `Code/js/chords.js`
- **Issue:** `Playback inversion` changes the synthesized chord audio, not the guitar shapes shown below it. Even with the disclaimer, learners often expect the diagram to change.
- **Improvement:** Clarify the audio-only label near the dropdown or show inversion voicings when supported.

### Custom fret ranges always keep the `Open` column
- **Where:** `Code/app.js` (`fretList()`)
- **Issue:** Picking frets `5–12` still renders column `0` (`Open`). That can be useful for open strings, but is surprising when the title reads `Frets 5–12`.
- **Improvement:** Either mention open strings in the title/label when included, or make keeping the open column an explicit option.

### Progression builder wipes edits without warning
- **Where:** `Code/js/tools.js` (`presetProgression()`)
- **Issue:** Changing `Mode` or `Starting idea` immediately replaces custom chord slots with a preset. Chords are also fixed to 4 beats and cannot be reordered or duplicated.
- **Improvement:** Confirm (or offer undo) before overwriting custom slots. Consider adding reorder/duplicate controls and optional per-chord beat durations later.

### Transposer quirks
- **Where:** `Code/js/tools.js`
- **Issue:**
  - Editing any input clears the output instead of live-updating.
  - **Copy result** only copies the *sounding chords*, not the *capo shapes* (often what a guitarist actually wants to play from).
- **Improvement:** Live-update valid inputs and add a separate **Copy capo shapes** action (or clear choice).

---

## 3. Keyboard, Data & Small Code Issues

### Fretboard keyboard navigation is tedious
- **Where:** `Code/app.js`
- **Issue:** Every note button is its own Tab stop (up to 150 stops on an unfiltered 24-fret board).
- **Improvement:** Use roving `tabindex` with arrow-key navigation across visible strings and frets, keeping Space/Enter selection and audio behavior.

### No backup/restore for local data
- **Where:** Browser `localStorage` across multiple modules
- **Issue:** Saved state is spread across **11 `localStorage` keys** (`noteColorPicker.v4`, `noteColorPicker.settings.v3`, `esguitar.instrument.v1`, `esguitar.views.v1`, `esguitar.practice.v1`, `esguitar.timer.v1`, `esguitar.training.v1`, `esguitar.lessons.v1`, `esguitar.care.v1`, `esguitar.tuner.v1`, `esguitar.progression.v1`). Clearing browser data wipes everything.
- **Improvement:** Add versioned JSON export/import with validation and a preview before restoring.

### Practice & ear-training feedback is shallow
- **Where:** `Code/js/practice.js`, `Code/js/training.js`, `Code/js/guides.js`
- **Issue:**
  - Completing the practice timer does not record a session log or history.
  - Ear training only stores cumulative per-mode totals—no breakdown of *which* intervals or chords are missed, and no reset control.
  - In `guides.js`, care checklist tasks disable to `Done today` with **no undo** (unlike lessons, which support undo).
- **Improvement:** Log completed timed sessions, track per-question misses for targeted ear-training practice, and add undo to the care checklist.

### Minor bugs & leftovers
- `Code/app.js`: Note info readout uses `Music.frequency(midi)` hardcoded to `440 Hz` instead of honoring the tuner's saved A4 calibration setting (`esguitar.tuner.v1`).
- `Code/app.js`: Contains unused legacy helpers (`CIRCLE5`, `MAJOR_STEPS`, `MINOR_STEPS`, `slug`, `toJson`, `toCss`, `toast`, `copy`)—`Studio.notify` replaced `toast`.
- `Code/app.js`: `saveView` queries `document.querySelector(".colorbtn.active")` globally instead of scoping to the fretboard section.
- [BACKLOG.md](../../BACKLOG.md) is out of date relative to the current code and [tests/README.md](../../tests/README.md): it still lists a left-handed toggle and claims chord diagrams are standard-tuning only, whereas `left: false` is now fixed in `Code/app.js` and alternate-tuning voicings are already implemented via `tunedVoicing()` in `Code/js/music.js`.

---

## Recommended Priority Order

### 1. Quick UX wins (small effort, high clarity)
- [x] Add jump links at the top of `#tools`. *(Done: added `.tool-jumps` nav in [index.html](../../Code/index.html), theme-matched styles in [studio.css](../../Code/studio.css), sticky-safe scroll & focus handler in [tools.js](../../Code/js/tools.js), and Playwright test in [browser.spec.cjs](../../tests/browser.spec.cjs).)*
- [x] UI alignment audit & fixes across desktop (1440px), tablet (768px), and mobile (375px). *(Done: fixed Chord finder checkbox/button overlap, chord diagram fret label clearance, Tuner reference-tone 1-line 6/3×2 grid, Progression builder grid & slot header alignment, mobile appbar theme-toggle row, mobile fretboard controls & Saved views row wrapping, single-line `<select>` alignment, Care guide `::before` marker alignment, number-input width inside `.form-row`, `.board-caption` top padding, and `.chord-output` min-height across [index.html](../../Code/index.html), [chords.js](../../Code/js/chords.js), [tools.js](../../Code/js/tools.js), and [studio.css](../../Code/studio.css).)*
- [x] Fix the `Fit all` button state/label so it doesn't look like a toggle, and move the `Select notes` gesture hint above/beside the board. *(Done: removed `active`/`aria-pressed` from `#btnFit` with descriptive tooltip, moved `#boardHelp` above `#board` with explicit tap/double-click/Space/Enter instructions, and removed the duplicate footnote line in [index.html](../../Code/index.html) and [studio.css](../../Code/studio.css).)*
- [x] Add **View in library** from the fretboard Explorer (reverse of **Open on fretboard ↗**). *(Done: added `#viewInLibrary` in `.board-caption` keeping Explorer's 2-row grid unchanged, wired in [app.js](../../Code/app.js), and extended `S.chords.show(pitch, id, nextKind)` in [chords.js](../../Code/js/chords.js) to support both chords and scales.)*
- [x] Add **Copy capo shapes** and live-updating transposition in `#tools`. *(Done: added `#copyCapo`, renamed `#copyTranspose` label to `Copy sounding`, and added `liveTranspose()` on input/change in [index.html](../../Code/index.html) and [tools.js](../../Code/js/tools.js); explicit `Transpose` click still shows validation errors.)*
- [x] Add undo to the Care checklist. *(Done: completed tasks now stay enabled as `Done today (undo)` with `aria-pressed="true"`, removing the task's date when clicked again in [guides.js](../../Code/js/guides.js).)*
- [x] Confirm or allow undo before Progression `Mode` / `Starting idea` overwrites custom slots. *(Done: tracks edits via `progressionDirty` and shows an inline `#undoProgression` (`Undo change`) button to restore the previous `mode`, `preset`, and chord slots in [index.html](../../Code/index.html) and [tools.js](../../Code/js/tools.js).)*

### 2. Navigation, data safety & cleanup (medium effort)
- [x] Implement arrow-key roving navigation on the fretboard grid. *(Done: added roving `tabindex` plus arrow-key movement across visible strings and frets in [app.js](../../Code/app.js).)*
- [x] Add JSON export/import backup for all 11 `localStorage` keys. *(Done: added versioned export and validated, confirmed restore controls in [studio.js](../../Code/js/studio.js), with themed footer actions in [index.html](../../Code/index.html) and [studio.css](../../Code/studio.css).)*
- [x] Honor tuner A4 calibration in fretboard `noteInfo` frequency display. *(Done: fretboard frequency readouts now use `esguitar.tuner.v1` calibration in [app.js](../../Code/app.js).)*
- [x] Remove dead legacy helpers in `Code/app.js` and scope `saveView`'s `.colorbtn.active` lookup. *(Done: removed unused helpers and restricted the active mode lookup to the fretboard section.)*
- [x] Update [BACKLOG.md](../../BACKLOG.md) to reflect the current codebase. *(Done: implemented, partial, and proposed statuses now match the current implementation.)*

### 3. Deeper learning value (medium–large effort)
- [~] Add key-appropriate note spelling for scale and chord learning contexts. *(Partial: added key-aware note-name support and scale/chord note chips. Full key-signature-aware titles, formulas, and diminished spellings remain for a focused follow-up.)*
- [ ] Add standard-tuning scale-position diagrams with fingerings in `Chords & scales`.
- [x] Add timed practice session history and per-item missed-question review in `Ear & rhythm`. *(Done: timed sessions now record locally with a weekly summary and clear action in [practice.js](../../Code/js/practice.js); ear/rhythm training tracks misses, prioritizes missed interval/chord types, and supports reset in [training.js](../../Code/js/training.js).)*
