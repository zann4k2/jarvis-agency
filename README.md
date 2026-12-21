# Jarvis Agency

Multi-user futuristic trading and command terminal. Each signed-in operator gets an isolated workspace with a custom agency name, accent theme, risk rules, public wallet tracker, watchlist, notes, and engine kill switches.

## Run locally

```bash
npm install
npm run dev
```

Open http://127.0.0.1:3000. The first account created becomes the Owner Admin.

## Data

Local development uses PGlite in `.pglite/`. Published hosting uses the platform Postgres database declared in `cursor-app.json`.

Wallets store public addresses only. Private keys, seed phrases, and brokerage passwords are rejected.

Market prices, weather, holdings, and social scores in the terminal are labeled sample data.
