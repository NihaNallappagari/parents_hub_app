# Hosting ParentsHub for free

This puts ParentsHub online as a website that parents open on their phones and add to their home screen. It looks and works like the mobile app, with no app store and no cost.

| Piece | Service | Free plan limits |
|---|---|---|
| Database | [Supabase](https://supabase.com) | Pauses after about a week with no activity (one click to resume, nothing is lost) |
| Backend (API) | [Render](https://render.com) | Sleeps after about 15 minutes idle; the next visit takes 30–60 seconds to wake it |
| Sign-up emails | [Brevo](https://www.brevo.com) | 300 emails a day |
| Website | [Vercel](https://vercel.com) | Plenty for a community app |

Do the steps in order: each one gives you something the next one needs. Sign in to Render and Vercel **with GitHub**, so they can see the `parents_hub_app` repo. Total time: about 30 minutes.

---

## 1. Database: Supabase

1. Create a free account at [supabase.com](https://supabase.com), then **New project**.
   - **Name:** `parentshub`
   - **Database password:** make a strong one and save it in your password manager. You need it in step 3 of this section.
   - **Region:** `East US (Ohio)`, the same region the backend uses, so they're fast together.
2. When the project is ready, go to **Database → Extensions**, search for `postgis` and turn it on.
3. Click **Connect** at the top of the page, choose the **Session pooler** connection string, and copy it. It looks like:
   ```
   postgresql://postgres.abcdefgh:[YOUR-PASSWORD]@aws-0-us-east-2.pooler.supabase.com:5432/postgres
   ```
   Replace `[YOUR-PASSWORD]` with the database password. This is your **`DATABASE_URL`**.
   Use the *Session pooler* one, not the *Direct connection*: Render can't reach the direct one.

The backend creates all the tables itself the first time it starts.

## 2. Sign-up emails: Brevo

New parents get a 6-digit code by email when they sign up. Render's free plan blocks normal email sending (SMTP), so the backend sends through Brevo's web API instead.

1. Create a free account at [brevo.com](https://www.brevo.com).
2. Add a sender: **Settings → Senders, domains & IPs → Senders → Add a sender**. Use the address the codes should come from (your Gmail works), then click the link in the confirmation email Brevo sends you. This address is your **`EMAIL_FROM`**.
3. Create an API key: **Settings → SMTP & API → API keys → Generate a new API key**. Copy it right away (it starts with `xkeysib-`). This is your **`BREVO_API_KEY`**.

Codes sent from a Gmail address through Brevo sometimes land in spam. Tell your first parents to check their spam folder. If you buy a domain later, verify it in Brevo and send from it instead.

## 3. Backend: Render

1. Create a free account at [render.com](https://render.com), signing in with GitHub.
2. **New → Blueprint**, pick the `parents_hub_app` repo. Render reads `render.yaml` and offers a free web service called `parentshub-backend`.
3. Fill in the three values it asks for:
   - `DATABASE_URL`: from step 1
   - `BREVO_API_KEY` and `EMAIL_FROM`: from step 2
4. Click **Apply** (or **Deploy Blueprint**). The first build takes a few minutes.
5. When it says **Live**, open the URL Render shows (like `https://parentshub-backend.onrender.com`). You should see:
   ```
   {"status":"ParentsHub API running"}
   ```
   Copy this URL, without a slash at the end. This is your **backend URL**.

## 4. Website: Vercel

1. Create a free account at [vercel.com](https://vercel.com), signing in with GitHub.
2. **Add New → Project**, and import `parents_hub_app`.
3. Before deploying:
   - **Root Directory:** click **Edit** and choose `mobile`.
   - **Framework Preset:** leave it as **Other**. `mobile/vercel.json` already sets the build command and output folder.
   - **Environment Variables:** add `EXPO_PUBLIC_API_URL` with your backend URL from step 3.
4. Click **Deploy**. After a couple of minutes you get a link like `https://parents-hub-app.vercel.app`.
5. Optional: for a nicer link, go to **Settings → Domains** and change it to something like `parentshub.vercel.app`, if that name is free.

The backend URL is built into the website when Vercel builds it. If you ever change it, update the variable and then **redeploy** (Deployments → ⋯ → Redeploy).

## 5. Try it

1. Open the Vercel link on your phone.
2. Create an account with your real email, then enter the code from the email. Check spam if it doesn't arrive.
3. Allow location when asked, so the feed shows requests near you.
4. Add it to your home screen:
   - **iPhone (Safari):** tap **Share** → **Add to Home Screen** → **Add**.
   - **Android (Chrome):** tap **⋮** → **Add to Home screen** (or **Install app**).

   It now opens full screen with the ParentsHub icon, like an app.

The hosted site starts with an empty database. The test parents (Maya, Sam and David) only exist on your Mac.

---

## Day to day

- **Updates go live by themselves.** Every push to `main` on GitHub makes Render rebuild the backend and Vercel rebuild the website.
- **First visit is slow after a quiet spell.** That's Render waking up the free backend (30–60 seconds). Later requests are fast.
- **If everything looks down after a week or more of no use,** open Supabase and click **Resume project**.
- **Reports from parents:** in Supabase, open the **SQL Editor** and run:
  ```sql
  SELECT created_at, target_type, target_id, reason, details FROM reports WHERE status = 'open' ORDER BY created_at;
  ```
- **Logs:** Render → `parentshub-backend` → **Logs** shows backend errors, including failed emails.

## Sharing it with parents

Send the Vercel link with a short note, for example:

> I'm trying out ParentsHub, a way for parents near us to help each other with medicine runs, pickups and quick questions. Open this on your phone, sign up, then add it to your home screen: https://parentshub.vercel.app

## Things the website can't do yet

- **Push notifications:** new requests show in the **Alerts** tab and its badge, which updates every 30 seconds while the app is open. Parents aren't notified when it's closed. The store apps fix this later.
- **App store listing:** parents find it through your link, not by searching a store.

## Troubleshooting

| What you see | Likely cause |
|---|---|
| Sign-in spins, then fails | The backend is waking up (wait a minute and try again), or `EXPO_PUBLIC_API_URL` is wrong or was added after the last deploy (fix it, then redeploy on Vercel) |
| Render deploy fails with a database error | `DATABASE_URL` is the *Direct connection* string or has the wrong password; use the *Session pooler* one |
| "type geography does not exist" in Render logs | PostGIS isn't turned on in Supabase (step 1.2) |
| No verification email | Check spam; then Render logs for a "Brevo refused" line (usually an unverified sender or a wrong API key) |
| Location never turns on | The phone has Location Services off, or the browser was denied: in Safari, **aA → Website Settings → Location → Allow** |

---

## Optional: the desktop web app

The `frontend/` folder is the original web app, made for computers. It can share the same backend: create a second Vercel project with **Root Directory** `frontend` and the variable `VITE_API_BASE_URL` set to the backend URL. It hasn't been tested against the hosted backend yet.

## Later: the app stores

When you're ready for the App Store ($99 a year) and Google Play ($25 once), the same backend is used:

1. In `mobile/`, run `npx eas-cli@latest init` once to create the Expo project (this also enables push notifications).
2. Build with the backend URL built in:
   `EXPO_PUBLIC_API_URL=https://parentshub-backend.onrender.com npx eas-cli@latest build --platform all`
3. Submit with `npx eas-cli@latest submit`.
