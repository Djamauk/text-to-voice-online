# Text2Voice

Text to speech web app: https://www.text2voice.store

Everything runs on Vercel: website, API (`api/`, `server/`), database (Neon from the Vercel Marketplace) and speech (AI Gateway). Stripe takes payments.

Set up: run `db/auth-tables.sql` then `db/app-tables.sql` on a new database, and set the variables in `.env.example`.

Local: `npm run dev`, with the API served on port 3000.
