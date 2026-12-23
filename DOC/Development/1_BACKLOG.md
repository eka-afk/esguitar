# ES Guitar: feature inventory and improvement backlog

Reviewed: 2026-12-23.

This is the local product tracker. The review visited all seven sections of the
live website and checked the relevant source. All backlog items below are
**proposals, not approved implementation work**. No application code was changed
as part of this review, and no GitHub issues were created.

## What the website already does

| Section | Available today |
| --- | --- |
| Fretboard | Open strings and frets 1-24; Standard, Drop D, DADGAD and Open G tunings; left-handed view; optional note sound; manual note selection; natural/sharp/color display modes; root, note, scale and chord exploration; note names/degrees; root emphasis; fit/rotate and preset/custom fret ranges; pitch/frequency/interval information; selected-note chord identification; saved views; theme, note colors and note-order customization. |
| Chords & scales | 12 chord qualities and 11 scales/modes in all 12 roots; formulas, note breakdowns, explanations and exercises; standard-tuning chord diagrams with finger numbers; individual shape playback; chord-inversion audio; ascending scale playback; opening the selected chord or scale on the fretboard. Inversion playback does not change the displayed guitar shapes. |
| Practice room | Metronome from 20-300 BPM; numeric/slider/increment controls and tap tempo; eight beats-per-bar choices; quarter/eighth/triplet/sixteenth subdivisions; first-beat accent; a 1-180-minute timer with pause/resume/reset; five guided exercises; saved starting and target tempos. The timer continues across sections; the metronome stops when leaving this section. |
| Learning hub | 14 text lessons across Foundations, Rhythm, Technique and Theory; search and topic/level filters; mark/undo practiced status; lesson actions that open the relevant fretboard view, chord, exercise, trainer or tool. |
| Ear & rhythm | Five modes: interval recognition, chord recognition, pitch memory, fretboard note quiz and rhythm imitation; starter/full sets; replay; an A4 reference for pitch memory; four quiz tunings; answer feedback; rhythm timing scores; saved cumulative statistics per mode. |
| Guitar tools | Microphone tuner and reference tones with alternate tunings and adjustable A4 calibration; key/capo transposition, flat-name preference and copying results; major/natural-minor circle of fifths with relative keys and diatonic chord links; exact/additional-tone chord finder; progression templates, key transposition, chord selection, add/remove, tempo and looping. Progression playback currently uses four beats per chord. |
| Help & care | Eight searchable care/troubleshooting guides and four checklist tasks with saved last-done dates. |

Shared capabilities: light/dark themes, global Stop audio, browser-local settings,
keyboard/touch interaction and responsive layouts. There is no account or audio
upload requirement. Microphone availability depends on the browser, secure
context, permission and device; reference tones do not require a microphone.

### Workflows that already connect these sections

- Choose a chord in the library -> hear its shapes -> open its notes on the neck.
- Select fretboard positions -> identify selected notes -> open a matching chord.
- Open a lesson -> use its action to start the related exercise or tool.
- Choose a circle-of-fifths key -> inspect its chords or explore its scale.
- Start a practice timer -> explore another section -> return using the timer badge.
- Transpose `C F Am G` up two semitones -> get `D G Bm A`; capo 2 allows the original shapes.

Do not rebuild the tuner, metronome, chord finder, saved views, alternate tunings
or lesson filters as if they were missing. Improvements should build on them.

## Observations behind the recommendations

1. **Finding the next useful action is harder than finding another feature.**
   Seven sections expose many controls, but there is no guided starting path.
   The Tools page also presents five different tools in one long page.
2. **Saved data has no built-in backup/restore flow.** Views, settings, targets,
   training totals and checklist dates live in browser storage. Clearing that
   storage removes them.
3. **Note navigation can be demanding.** In the reviewed 726px-wide preview, the
   full-range A-major view had 89 separate note-button Tab stops and rendered
   note buttons approximately 17.8 CSS pixels wide. An unfiltered 25-position,
   six-string board can contain 150 note buttons. These are measurements of
   particular views, not a blanket accessibility compliance judgment.
4. **Saving targets is not the same as tracking sessions.** The practice timer
   persists its current state, but completing it does not create a session log.
   Training saves per-mode totals rather than a history of particular mistakes.
5. **Musical context is partly independent between tools.** The reviewed
   fretboard root was A while the library and progression roots were C. This
   is current behavior, not a defect; explicit context transfer could reduce
   repeated selections without surprising users with automatic synchronization.
6. **Some limitations are already disclosed.** Chord diagrams use standard
   tuning; scale mode has no fingering diagrams; enharmonic pitch names are
   simplified even though interval degrees retain their musical spelling.
   These are enhancement opportunities, not newly discovered factual errors.

Evidence: [fretboard implementation](Code/app.js),
[musical definitions](Code/js/music.js), [library rendering](Code/js/chords.js),
[practice state/timer](Code/js/practice.js),
[training statistics](Code/js/training.js), [tools/progression editing](Code/js/tools.js),
[lessons/care](Code/js/guides.js), and [shared storage](Code/js/studio.js).

## Prioritized tracker

Priority: **P1** = next candidates; **P2** = useful follow-ups;
**P3** = optional expansion. Effort is relative: **S** = narrow change,
**M** = several interacting surfaces, **L** = broader musical/data/deployment work.
These are not time estimates or delivery commitments.

| ID | Priority | Kind | Effort | Proposal | Status |
| --- | --- | --- | --- | --- | --- |
| ESG-01 | P1 | Protect data | M | Local backup and restore | Implemented |
| ESG-02 | P1 | Simplify | M | Guided starting paths and optional basic controls | Proposed |
| ESG-03 | P1 | Simplify/accessibility | M | Arrow-key fretboard navigation | Implemented |
| ESG-04 | P1 | Simplify/touch | S | Built-in larger-note practice views | Proposed |
| ESG-05 | P1 | Add | M | Timed-session history and progress | Implemented |
| ESG-06 | P2 | Simplify | S | Jump directly to a guitar tool | Proposed |
| ESG-07 | P1 | Learning accuracy | M | Key-appropriate note spelling | Partial |
| ESG-08 | P2 | Simplify | M | Fretboard-to-library details and explicit context transfer | Proposed |
| ESG-09 | P2 | Add | L | Scale-position and fingering diagrams | Proposed |
| ESG-10 | P2 | Improve | M | Progression reordering and flexible durations | Proposed |
| ESG-11 | P2 | Improve | M | Focused ear-training practice | Implemented |
| ESG-12 | P2 | Simplify | S | Rename and update saved views | Proposed |
| ESG-13 | P2 | Add | M | Printable/exportable study sheets | Proposed |
| ESG-14 | P3 | Distribution | L | Hosted HTTPS and installable offline app | Proposed |
| ESG-15 | P3 | Expand | L | Additional chord qualities and scales | Proposed |

### ESG-01: Local backup and restore

- [x] Export a versioned file containing only this app's recognized saved data,
  including views, preferences, practice targets, training totals and care dates.
- [x] Validate imports and preview their effect before confirmation; report
  malformed or unsupported data without changing existing settings.
- [x] Verify round-trip restoration in a fresh browser context.
- Decision before building: whether restore replaces data or merges it. Do not
  silently overwrite existing views or export unrelated browser-storage keys.

### ESG-02: Guided starting paths and optional basic controls

- [ ] Offer clear starting actions such as "Learn a chord", "Practice a change"
  and "Train my ear", reusing existing lessons and tools.
- [ ] Prototype progressive disclosure for advanced fretboard options, following
  the existing collapsed colors/note-order panel rather than duplicating it.
- [ ] Clarify the current Play/Select interaction. Preserve existing mouse,
  touch and keyboard gestures unless a replacement is explicitly approved.
- Decision before building: lightweight quick-start cards versus a persistent
  Basic/Advanced preference. Do not add a mandatory onboarding wizard.

### ESG-03: Arrow-key fretboard navigation

- [x] Make Tab enter/leave the note grid instead of visiting every note.
- [x] Use arrow keys to move between visible strings/frets; keep Space/Enter
  selection and existing pitch/audio behavior.
- [x] Preserve sensible focus after filtering or changing range, and make
  navigation match the visual layout in left-handed and rotated views.
- [x] Cover the behavior with keyboard regression tests.

### ESG-04: Built-in larger-note practice views

- [ ] Reuse existing range/saved-view functionality for named starting views,
  such as "First position: frets 0-5" and "Lead practice: frets 5-12".
- [ ] Provide an easy larger-note path without changing the existing Fit all
  default or introducing forced horizontal scrolling.
- [ ] Measure the transformed, on-screen note targets at 320px and 375px widths;
  aim for at least 24 CSS pixels per target in the larger-note view.
- Keep the existing one-octave button and Rotate action; do not duplicate them.
  Custom ranges currently retain the open-string column.

### ESG-05: Timed-session history and progress

- [x] Record completed timed sessions with date, exercise, timer duration and
  relevant tempo settings; optionally allow a short practice note.
- [x] Show recent sessions and a simple weekly summary.
- [x] Handle pause/resume, reload and completion without duplicate records.
- [x] Provide deletion and include the new data in backup/restore.
- Label these as timed sessions, not proof of minutes actually spent playing.
  Streaks and gamification are optional, not part of the initial scope.

### ESG-06: Jump directly to a guitar tool

- [ ] Add compact in-page navigation for Tuner, Transposer, Circle, Finder and
  Progression, especially useful on narrow screens.
- [ ] Scroll/focus the chosen heading while keeping all existing tools available.
- [ ] Preserve the `#tools` route and intended audio behavior. New fragment
  names must not accidentally trigger the application's unknown-page fallback.
- Prefer jump controls before introducing another navigation hierarchy or tab system.

### ESG-07: Key-appropriate note spelling

- [ ] Retain pitch-class/MIDI calculations while displaying musically spelled
  note names in chord/scale learning contexts.
- [ ] Verify examples such as C# major containing E# and B#, Bb major using Bb/Eb,
  and C diminished seventh containing Bbb rather than naming that tone A.
- [ ] Keep formulas, interval labels, diagrams and playback in agreement across
  all supported roots; retain simple enharmonic labels where no key is selected.
- This improves a currently disclosed simplification; it does not mean the
  existing enharmonic pitches or audio frequencies are wrong.

### ESG-08: Fretboard-to-library details and explicit context transfer

- [ ] Add a way to open the current Explorer chord/scale's explanation in the
  library. The reverse library-to-fretboard action already exists.
- [ ] Carry root, kind and definition through this round trip.
- [ ] Make any transfer of tuning/key to another tool explicit; do not silently
  overwrite independent tool selections or saved preferences.
- Put additional actions outside the approved two-row Explorer control layout.

### ESG-09: Scale-position and fingering diagrams

- [ ] Add named, playable scale-position examples with suggested fingers, roots
  and a clearly stated tuning.
- [ ] Link each example to the matching fretboard range and a suitable practice
  exercise; preserve the full-neck exploration option.
- [ ] Validate every displayed position against string pitches and scale tones.
- Start with a small, well-checked standard-tuning set. Do not imply that
  standard-tuning fingerings automatically work in alternate tunings.

### ESG-10: Progression reordering and flexible durations

- [ ] Add reordering with both keyboard controls and optional drag interaction;
  consider duplicating a selected chord without rebuilding the progression.
- [ ] Add optional per-chord beat durations while retaining four beats as the
  default, if this additional control is approved.
- [ ] Keep playback timing, visual highlighting, looping, edits and saved data
  synchronized, including backward compatibility with existing progressions.
- These can be delivered separately; neither requires a new progression page.

### ESG-11: Focused ear-training practice

- [x] Record enough per-question information to identify missed intervals or
  chord qualities, instead of relying only on cumulative per-mode totals.
- [x] Offer an explicit "practice missed types" option; retain Starter/Full sets.
- [x] Show understandable recent results without mixing rhythm timing scores
  with note/chord answer accuracy.
- [x] Keep the data local, migrate old totals safely, and support reset/backup.

### ESG-12: Rename and update saved views

- [ ] Rename an existing view without recreating it.
- [ ] Explicitly update/replace a selected view with the current configuration,
  rather than always appending another entry.
- [ ] Preserve view identifiers, make overwrites clear, and retain confirmation
  for deletion. Do not silently deduplicate views that share a name.

### ESG-13: Printable/exportable study sheets

- [ ] Produce a clean print/PDF or image/SVG representation of a selected
  fretboard view or chord diagram.
- [ ] Include root, tuning, fret range and a readable note/degree legend.
- [ ] Omit navigation and unrelated personal progress; verify contrast in print.
- This is a visual reference export, distinct from the data backup in ESG-01.

### ESG-14: Hosted HTTPS and installable offline app

- [ ] Decide where the static site should be hosted before adding installability.
- [ ] Add a manifest and versioned offline caching with a clear update flow,
  without adding accounts, uploads or an unnecessary backend.
- [ ] Test permission handling, deep links, offline use and data continuity.
- Current local files already work offline, and supported local-file contexts
  can expose microphone access. This proposal improves hosted distribution,
  portable links and installation; it is not a prerequisite for all current use.

### ESG-15: Additional chord qualities and scales

- [ ] Consider Locrian, half-diminished seventh and selected ninth/extended
  chords only after identifying a useful learning workflow for them.
- [ ] Update formulas, spellings, playback, voicings, finder matching,
  transposition symbols and training pools together wherever applicable.
- [ ] Validate supported roots, omissions and fingerings; do not add dropdown
  entries whose diagrams or explanations are incomplete.

## Recommended implementation order

1. **ESG-04:** a small usability win using existing fretboard infrastructure.
2. **ESG-01:** protect the saved data users already create.
3. **ESG-03:** reduce keyboard effort without adding more visible controls.
4. Select **ESG-02** or **ESG-05** based on whether the next goal is easier
   onboarding or better daily-practice continuity.
5. Address learning depth and notation with **ESG-07**, **ESG-08** and **ESG-09**.

This is a suggested sequence, not a declaration of technical dependencies.
None of these proposals has been started or assigned.

## Guardrails for future changes

- Preserve the approved Explorer layout: root/type on top, definition/Clear
  underneath, with stable positions in None, note-only, Scale and Chord modes.
- Keep the default note highlight `#3D422E`, existing custom colors and saved views.
- Keep existing Fit all, alternate tunings, left-handed/rotated views, and
  keyboard/touch interactions working.
- Keep audio cancellation and microphone cleanup reliable across navigation.
- Use progressive disclosure and existing cross-links before adding more buttons
  or another top-level page.
- Keep the local-first/no-upload model unless the user explicitly approves a change.
- Do not prioritize accounts, social features, recording/upload, cloud sync or a
  broad rewrite without a concrete user need.
- Validate relevant music data, interactions and responsive geometry using the
  [existing test workflow](tests/README.md).

## Tracking rules

Change a proposal's status to Approved before implementation. Use In progress
while building, and Done only after its acceptance checks pass. Check off the
individual criteria as they are verified and record any intentionally deferred
scope. Reassess priority after real use; do not treat this list as a commitment
to implement every possible feature.

This review produced documentation only. The full automated test suite was not
rerun for this inventory; the browser inspection and source checks establish the
current capabilities and observations, not a new exhaustive QA certification.
