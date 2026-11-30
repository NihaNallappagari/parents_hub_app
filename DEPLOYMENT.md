# Deploying ParentsHub (free tier)

Three services for the backend and web app, in this order — database first, since the backend needs its URL; backend second, since the frontend needs its URL.

## 1. Database — Supabase

1. Create a free project at [supabase.com](https://supabase.com).
2. Once it's provisioned, go to **Database -> Extensions**, search `postgis`, and enable it.
   (The backend also tries to `CREATE EXTENSION IF NOT EXISTS postgis;` on startup, but Supabase's free-tier role sometimes can't do that itself — enabling it here first avoids a startup failure.)
3. Go to **Project Settings -> Database -> Connection string -> URI**. Copy it — you'll paste it into Render in the next step as `DATABASE_URL`.
4. Free-tier note: Supabase pauses a project after a week of no traffic. It's a one-click "Resume" in their dashboard, not data loss — but don't be surprised if it looks down after being idle.

## 2. Backend — Render

1. Push this repo to GitHub if you haven't already (it already has a `render.yaml` at the root, so Render can set it up automatically).
2. In Render, **New -> Blueprint**, point it at this repo. It'll read `render.yaml` and propose a `parentshub-backend` web service on the free plan.
3. When it asks for env vars, paste:
   - `DATABASE_URL` — the Supabase connection string from step 1
   - `SMTP_EMAIL` / `SMTP_APP_PASSWORD` — optional, only needed if you want real signup verification emails to send (see `backend/.env.example`). Without them, OTP codes just aren't emailed — they're still generated and stored in the `users` table.
4. Deploy. Once it's live, copy the service URL Render gives you (something like `https://parentshub-backend.onrender.com`) — the frontend needs it next.
5. Free-tier note: the free web service spins down after ~15 min idle. The first request after that has a slow (~30-50s) cold start while it wakes back up.

## 3. Frontend — Vercel

1. In Vercel, **Add New -> Project**, import this repo.
2. Set **Root Directory** to `frontend`.
3. Add an environment variable: `VITE_API_BASE_URL` = the Render backend URL from step 2 (no trailing slash).
4. Deploy. Vercel auto-detects the Vite framework preset; `vercel.json` in `frontend/` handles the SPA fallback so client-side routes like `/feed` or `/posts/:id` don't 404 on refresh.

## Verify it's wired together

Visit the Vercel URL and try signing up. If the request hangs or errors, open the browser devtools Network tab — a failed call to the Render URL usually means `VITE_API_BASE_URL` wasn't set (or was set after the last deploy — Vite bakes env vars in at build time, so changing it requires a redeploy, not just a dashboard edit).

## Mobile app

1. In `mobile/`, run `npx eas-cli@latest init` once to create the Expo project (this also enables push notifications).
2. Build with the deployed backend's URL baked in:
   `EXPO_PUBLIC_API_URL=https://parentshub-backend.onrender.com npx eas-cli@latest build --platform all`
3. Submit with `npx eas-cli@latest submit`. You need an Apple Developer account for the App Store and a Google Play developer account for Android.
