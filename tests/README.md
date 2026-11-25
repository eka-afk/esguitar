# Testing ES Guitar

Use Node.js 20 or newer:

```sh
npm install
npm test
npx playwright install chromium
npm run test:browser
```

The browser suite opens the actual local HTML file, like the studio's file-based
preview. Each test uses isolated browser storage; it does not change your saved
views, practice history, or settings.

To use an installed Edge browser instead of downloading Chromium, in PowerShell:

```powershell
$env:PLAYWRIGHT_CHANNEL = "msedge"
npm run test:browser
```

Coverage includes all seven sections and every static button/form control; every
fretboard position in all four tunings; all chord/scale roots, inversions and
shape playback controls; filters, lesson actions, training modes, practice tools,
transposition, circle keys, progression editing, saved data, invalid inputs,
keyboard/touch interaction, and layouts from 320 to 1440 pixels wide. The final
coverage test fails if any static button or form control was never exercised.

The header's tuning dropdown is shared across all sections. Checks cover saved
tuning and view loading/reset, tuner references and calibration migration,
fret-quiz question invalidation, and tuning-aware chord diagrams and playback.
Alternate-tuning voicings retain every required chord tone, use at most four
fingers, and fit within five frets. Responsive checks keep tuning immediately
left of Stop audio, including while the practice timer badge is visible.
Note-based tuning names such as DADGAD omit redundant parenthetical notes.

Explorer note/chord/scale selections keep every fretboard position visible.
Matching notes use the chosen highlight color; other notes stay white with
readable pitch labels. Checks cover both themes, inactive-note playback, and
older saved Explorer views.

Note sound lives with the fretboard view controls, without a separate instrument
strip or handedness toggle. Older left-handed saved views still load in the
standard orientation, preserving their other settings.

Light-theme checks cover bright panels across all seven sections, toolbar label
contrast of at least 4.5:1, custom page-color persistence, and switching back to
dark mode at mobile, tablet, and desktop widths.
Theme-button checks cover sun/moon action icons, accessible names and tooltips,
keyboard activation, and updates after reloads and custom page-color changes.

Audio plays through real Web Audio with browser output muted. Playback pitches
and settings are checked programmatically. Microphone tests use synthetic audio
and simulated permission errors, and clipboard tests capture writes without
changing the system clipboard. Real microphone hardware, permission dialogs,
speaker output, and operating-system clipboard permissions still need a manual
check on the intended device.
