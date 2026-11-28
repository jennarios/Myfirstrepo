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
- **10-second film-leader countdown**, then the **reveal** with a curtain animation.
- **TV mode:** open `/tv` on the TV's web browser and enter the invite code (or AirPlay/cast it). Shows the countdown, who's coming, snacks, a QR code to join, live clues and leaderboard, and the big reveal. Read-only: it never shows anyone's pick or the host's service/price info. The host gets an "Open in Disney+/Netflix/…" button.

The host can turn snacks, board games and party games on or off.

## Run it

Requires [Node.js](https://nodejs.org) 18 or newer.

```bash
cd good-reel-hunting
npm install
npm start
```

Open http://localhost:3000. Other phones on the same Wi-Fi can open `http://<this-computer's-IP>:3000`.

**Testing tip:** as host, go to the **Family** tab and use **Open doors now** and **Start movie now** to skip ahead without waiting.

## Put it online (Render + Neon, both free to start)

1. **Database (Neon):** sign up at neon.tech → create a project → copy the **connection string** (starts with `postgresql://`).
2. **App (Render):** sign up at render.com with GitHub → **New → Blueprint** → choose this repository and branch → Render reads `render.yaml`.
3. When asked for `DATABASE_URL`, paste the Neon connection string → **Apply**.
4. After a few minutes you get a web address like `https://good-reel-hunting.onrender.com`.

Without `DATABASE_URL` the app saves to `data/db.json` (fine on your own computer, erased on Render's free plan).
On the free plan the app sleeps after ~15 min of no visitors; the next visit takes ~30–60 s to wake.

**Real movies (TMDB):** in Render → your service → **Environment**, add `TMDB_API_KEY` with your key from themoviedb.org (Settings → API). The app then shows real movies and posters for the host's services, filtered by the host's highest allowed rating. Rental prices are estimated from release date (TMDB has no prices). Without a key, the sample list is used. Before a public/paid launch, TMDB requires a commercial license, and JustWatch's terms for streaming data need checking.

**Add to home screen:** open the web address on a phone → iPhone: Share → *Add to Home Screen*; Android: ⋮ → *Add to Home screen*.

## How it's built

| Piece | File |
|---|---|
| Server, rules, and privacy (who sees what) | `server.js` |
| Saving (Postgres or local file) | `store.js` |
| Movie data (TMDB or sample list) | `movies.js` |
| Hosting setup | `../render.yaml` |
| Sample movie catalog | `data/catalog.js` |
| App screens | `public/app.js` |
| Look & feel (marquee theme) | `public/styles.css` |


## Not real yet (prototype)

- **Rental prices are estimates** (by release date). Exact prices would need a service like Watchmode.
- **Streaming data is US-only** for now. A public launch should let each host pick their country.
- **Streaming services can't be signed into.** None of them offer that to outside apps, so the host checks off what they subscribe to instead.
- **Auto-playing on the TV** isn't possible on most TVs. The reveal gives the host an "Open in …" button instead. Roku remote-launch is a possible future bonus.
- **No real accounts yet.** Each phone remembers its invite.

## Ideas queued up

- Director themes (styles are CSS variables, so a new theme is one block in `styles.css`)
- **TAPES** theme: movies as VHS tapes on a shelf, a tape bin for secret picks, a VCR-clock countdown, and a static → ▶ PLAY reveal
- Pre-show music via Spotify / Apple Music
- More games, including paid unlocks via the App Store / Google Play
- Real iPhone/Android apps and push notifications for the countdown
