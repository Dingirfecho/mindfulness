# mindfulness
The Vajrakula Mindfulness App

A guided journey through *Scientific Mindfulness* by Federico Andino, drawn like a 16-bit console game. It starts as a web test and will be packaged for the App Store and Google Play.

## Web test (`apps/web`)

Plain HTML, CSS and JavaScript, with no build step and no dependencies. Open `apps/web/index.html` in a browser, or serve the folder:

    cd apps/web && python3 -m http.server 8000

What it covers: the 4-7-8 breath, mindful breathing, the Pic before and after, the journal, and a short dérive with five companions.

- `js/gfx.js`: the renderer. 320 × 224 pixels, 64 colours on screen out of 512.
- `js/art.js`: the people, the room and the five streets, all drawn by code.
- `js/audio.js`: music, bells and breath cues made with FM synthesis.
- `js/game.js`: the order of the journey, the practices and the journal.
- `i18n/`: one file per language (en, es, pt, fr, el, hi). All of them have the same keys. The translations are drafts and need a review by a native speaker.

The journal stays in the browser's local storage. Nothing is sent anywhere.

Add `?fast=20` to the address to run the timers 20 times faster while testing.
