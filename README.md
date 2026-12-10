# SpeckyG

[Open the app](https://pjmitchell7.github.io/speckyg-app/)

SpeckyG is a mobile-first voice conversation prototype with a Jamaican parrot character. I built the app with React, TypeScript, and Three.js. The character gestures during replies, and reduced-motion mode keeps speech articulation while limiting larger movements.

Tap the microphone to start a conversation. Browser speech recognition is available where supported. Compatible browsers can use an optional on-device voice pack instead. Online replies use Pollinations after opt-in. Recognized text goes to the provider when that mode is enabled. A separate scripted voice preview runs locally.

## Run locally

Use Node 22 or later. Run `npm ci`, then `npm run dev`. Use `npm test` for the test suite and `npm run build` for the static site.

The software is MIT licensed. See [asset notices](ASSET-NOTICES.md) for artwork and character assets.
