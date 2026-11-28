# 📱 Good Reel Hunting: iPhone & Android app

The phone app version of Good Reel Hunting, built with [Expo](https://expo.dev). It talks to the live server at `https://good-reel-hunting.onrender.com`, so nights created in the app and on the website are the same.

## Try it on your iPhone (free, with Expo Go)

1. Install **Expo Go** from the App Store.
2. On your Mac, in Terminal:
   ```bash
   cd mobile-app        # (drag the folder in after typing "cd ")
   npm install          # first time only
   npx expo start
   ```
3. A QR code appears. Open your iPhone **Camera**, point it at the QR code, and tap the banner. The app opens in Expo Go.

Your Mac and iPhone need to be on the same Wi-Fi. If it won't connect, stop it (Control + C) and run `npx expo start --tunnel` instead.

Edits to the code reload on the phone automatically while `npx expo start` is running.

## What's in it

- Host setup (date, arrive-by and start times, services, paid-movie limit, extras)
- Join with a 6-letter code
- Secret movie picks, countdown with chasing marquee bulbs, snacks, board game vote
- Guess Tonight's Movie, and the curtain reveal with an "Open in …" button for the host
- **Forehead Flicks with tilt controls:** tilt the phone down for "got it", up to pass
- Haptic buzzes throughout

## Code map

| What | Where |
|---|---|
| App start, fonts, screen switching | `App.js` |
| Colors and fonts (themes) | `src/theme.js` |
| Server connection | `src/api.js` |
| Buttons, cards, marquee bulbs, posters | `src/components.js` |
| Screens | `src/screens/` |

To point the app at a server on your Mac instead of the live one:
`EXPO_PUBLIC_API_URL=http://<your-mac-ip>:3000 npx expo start`

## Later: App Store and Google Play

Builds are made in the cloud with EAS (`npx eas-cli build`). This needs an Apple Developer account ($99/yr) for iPhone and a Google Play account ($25 once) for Android.
