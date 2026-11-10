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

Audio plays through real Web Audio with browser output muted. Playback pitches
and settings are checked programmatically. Microphone tests use synthetic audio
and simulated permission errors, and clipboard tests capture writes without
changing the system clipboard. Real microphone hardware, permission dialogs,
speaker output, and operating-system clipboard permissions still need a manual
check on the intended device.
