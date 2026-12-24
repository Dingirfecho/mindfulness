# mindfulness
The Vajrakula Mindfulness App

A guided journey through *Scientific Mindfulness* by Federico Andino, drawn like a 16-bit console game. It is one web game, packaged as an iPhone and an Android app.

To publish: [PUBLICAR.md](PUBLICAR.md) (in Spanish).

## The game (`apps/web`)

Plain HTML, CSS and JavaScript, with no build step and no dependencies. Open `apps/web/index.html` in a browser, or serve the folder:

    cd apps/web && python3 -m http.server 8000

What it covers: the four weeks (breath, positions, body scan, poems, mindful eating, mindful walking), a free meditation of any length, each practice on its own, and the two group practices, the shared table and the dérive, with five companions. There are also guides to do both with real people. Each person makes their own character first: skin, hair, clothes, details, or one of 26 other beings from the Buddhist sutras, Thai and Tibetan folklore and fantasy. Each being comes in feminine, masculine and non-binary versions.

- `js/gfx.js`: the renderer. 320 × 224 pixels, 64 colours on screen out of 512.
- `js/art.js`: the people, the four places and the five streets, all drawn by code.
- `js/audio.js`: music, bells and breath cues made with FM synthesis.
- `js/game.js`: the order of the journey, the practices and the journal.
- `i18n/`: one file per language (en, es, pt, fr, el, hi). All of them have the same keys. The translations are drafts and need a review by a native speaker.

The journal stays on the device. There is no account and nothing is sent anywhere. The journal screen can save a copy to a file and read it back on another device.

Before each practice the person can change the minutes, the breaths and the steps. The book's values are the starting point, and the choice is remembered.

Free meditation shows no clock: the sky in the window goes from night to day and bells ring at the end. The bells are scheduled on the audio clock when the session starts. A phone that locks its screen can still silence a web page, so the apps also schedule a notification.

Add `?fast=20` to the address to run the timers 20 times faster while testing.

## The apps (`apps/app`, `apps/ios`, `apps/android`)

[Capacitor](https://capacitorjs.com) wraps the web game, which travels inside the package and works offline.

- `apps/app/native.js`: what only the phone can do. The bell as a notification, a second copy of the journal in the app's settings, the share sheet, the screen kept awake and Android's back button.
- `apps/app/build-www.mjs`: puts the game and `native.js` together.
- `apps/app/make-assets.cjs`: draws the icons and launch screens with the game's own art.
- `store/make-screenshots.cjs`: takes the store screenshots from the real game.

## Readings left out

The book cites PMC6230922 for mindful eating and PMC5575449 for meditation and emotion, but the first is a cardiac paper and the second is about resonance breathing. The game does not cite either until they are checked.
