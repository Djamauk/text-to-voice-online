# Text2Voice

Text to speech web app: https://www.text2voice.store

- Front end: Vite, React, TypeScript (hosted on Vercel; pushes to `main` deploy).
- Back end: Supabase (auth, database, edge functions), Stripe, OpenAI TTS.
- Vercel does not deploy `supabase/`. Run new migrations and deploy changed functions in Supabase separately, then set `SAMPLES_LIVE` to `true` in `src/pages/Landing.tsx`.

Local: `npm install`, then `npm run dev`.
