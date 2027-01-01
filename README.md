# Text2Voice

Text to speech web app: https://www.text2voice.store

Everything runs on Vercel: website, API (`api/`, `server/`), database (Neon from the Vercel Marketplace) and speech (AI Gateway). Stripe takes payments.

Set up: add the database and the variables in `.env.example`. The build creates the tables on an empty database.

Local: `npm run dev`, with the API served on port 3000.
