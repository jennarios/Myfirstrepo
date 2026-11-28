# 🎬 Good Reel Hunting

Family movie night, made into an event.

- **Host** sets the date, an *arrive-by* time and a *movie starts* time, picks their streaming services, and decides whether paid rentals are allowed (up to $5, up to $12, or any price).
- **Family joins** with a 6-letter invite code or link.
- **Secret bucket:** everyone picks a movie only they can see. Guests only see movies the host can actually play, with no service names or prices.
- **The draw:** if 2+ people pick the same movie, the most-picked wins (ties are a coin flip). Otherwise, one pick is drawn at random.
- **Countdown** changes color through the stages: Coming Soon → Now Seating → Previews (last 10 min) → Now Showing.
- **Snack sign-up:** claim what you're bringing, and it's crossed off for everyone.
- **Board game vote:** suggest games, tap "I'm in", and the most votes rises to the top.
- **Guess Tonight's Movie:** when doors open, clues about the winning movie unlock one by one. Guess earlier for more points.
- **Forehead Flicks:** phone-on-forehead charades with movie titles.
- **Reveal** at showtime with a curtain animation. The host gets an "Open in Disney+/Netflix/…" button.

The host can turn snacks, board games and party games on or off.

## Run it

Requires [Node.js](https://nodejs.org) 18 or newer. There's nothing to install.

```bash
cd good-reel-hunting
npm start
```

Open http://localhost:3000. Other phones on the same Wi-Fi can open `http://<this-computer's-IP>:3000`.

**Testing tip:** as host, go to the **Family** tab and use **Open doors now** and **Start movie now** to skip ahead without waiting.

## How it's built

| Piece | File |
|---|---|
| Server, rules, and privacy (who sees what) | `server.js` |
| Sample movie catalog | `data/catalog.js` |
| App screens | `public/app.js` |
| Look & feel (marquee theme) | `public/styles.css` |

Data is saved to `data/db.json`.

## Not real yet (prototype)

- **Movie availability and prices are sample data.** Next step: TMDB "watch providers" for what's on each service, plus Watchmode (or similar) for rental prices.
- **Streaming services can't be signed into.** None of them offer that to outside apps, so the host checks off what they subscribe to instead.
- **Auto-playing on the TV** isn't possible on most TVs. The reveal gives the host an "Open in …" button instead. Roku remote-launch is a possible future bonus.
- **No real accounts yet.** Each phone remembers its invite.
- **Hosting:** this needs to be put on a server (e.g. Render, Railway, Fly.io) so family can join from anywhere.

## Ideas queued up

- Director themes (styles are CSS variables, so a new theme is one block in `styles.css`)
- Pre-show music via Spotify / Apple Music
- More games, including paid unlocks via the App Store / Google Play
- Real iPhone/Android apps and push notifications for the countdown
