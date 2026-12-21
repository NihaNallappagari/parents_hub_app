# ParentsHub 👨‍👩‍👧‍👦

A hyperlocal parent-to-parent help network. Parents post requests (medicine runs, school pickups, borrowed gear, quick questions) that notify nearby parents based on real distance and, optionally, kids' ages. Requests expire based on urgency, and parents who help earn kudos and a trust score.

Why this app exists, and how it compares with similar apps: [WHY.md](WHY.md).

## Screenshots

### Mobile app

| Nearby feed | Request and comments | Ask for help |
|---|---|---|
| <img src="docs/screenshots/mobile/01-feed.jpg" width="240" alt="Nearby feed"> | <img src="docs/screenshots/mobile/02-request.jpg" width="240" alt="Request with comments"> | <img src="docs/screenshots/mobile/03-ask-for-help.jpg" width="240" alt="Ask for help form"> |
| **Alerts** | **Profile** | **Sign in** |
| <img src="docs/screenshots/mobile/04-alerts.jpg" width="240" alt="Alerts"> | <img src="docs/screenshots/mobile/05-profile.jpg" width="240" alt="Profile"> | <img src="docs/screenshots/mobile/06-sign-in.jpg" width="240" alt="Sign in"> |

### Web app

|  |  |  |
|---|---|---|
| ![Feed](docs/screenshots/01-feed.jpg) | ![Create Request](docs/screenshots/02-create-post.jpg) | ![Post detail](docs/screenshots/03-post-detail.jpg) |
| ![Notifications](docs/screenshots/04-notifications.jpg) | ![Messages](docs/screenshots/05-messages.jpg) | ![Login](docs/screenshots/06-login.jpg) |

---

## What's in this repo

```
parents_hub_app/
├── backend/     FastAPI + PostgreSQL/PostGIS API, shared by both apps
│   ├── main.py
│   └── tests/   pytest suite (needs a local Postgres with PostGIS)
├── mobile/      iPhone + Android app (Expo / React Native, TypeScript)
│   └── src/
│       ├── app/          Screens. Every file is a route (Expo Router)
│       ├── components/   Shared UI
│       └── lib/          API client, auth, push, location
└── frontend/    Web app (React + Vite + Tailwind)
```

## Features

- **Ask for help** with a priority: Emergency Medical (visible 24h), Important (48h) or General (7 days)
- **Nearby matching**: requests notify parents within 5–50 miles, optionally only those with kids in an age range
- **"I can help"**: one tap to offer, with a "Withdraw" option if plans change; the requester sees everyone who offered
- **Comments, direct messages and an inbox** with unread counts
- **Kudos and 1–5 star ratings** for whoever helped, which build their trust score
- **Push notifications** (mobile). Emergency requests use a separate high-priority alert channel on Android
- **Privacy**: other parents only see your city and an approximate distance (rounded to half a mile), never your address
- **Safety**: block parents, report requests, comments or people, and delete your account from inside the app

## Security model

- Passwords are hashed with scrypt. Accounts from before hashing was added are upgraded the next time they log in.
- Login returns a random session token. The server stores only its SHA-256 and checks it on every request (`Authorization: Bearer …`). Who you are always comes from the token, never from a parameter.
- You can only read your own messages and notifications, and only edit or delete your own requests.
- Email verification codes allow 5 wrong tries, then a new code is needed.

---

## Running it locally

### 1. Database (PostgreSQL + PostGIS)

```bash
createdb parentshub
psql -d parentshub -c "CREATE EXTENSION IF NOT EXISTS postgis;"
```

The backend creates and updates its tables on startup.

### 2. Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env    # optional: Gmail SMTP for real verification emails
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

API docs: http://localhost:8000/docs. Without SMTP set up, verification codes aren't emailed. Read them from the `users.verify_token` column instead.

`--host 0.0.0.0` lets a phone on the same Wi-Fi reach the backend.

### 3. Mobile app

Needs **Node 22.13 or newer**.

```bash
cd mobile
npm install
npx expo start
```

Scan the QR code with the **Expo Go** app on your phone, or press `i` / `a` for the iOS simulator or Android emulator. In development the app finds the backend at the same computer's IP on port 8000. To use a deployed backend instead, set `EXPO_PUBLIC_API_URL`.

**Push notifications** need two extra steps, because Expo Go can't receive them:
1. `npx eas-cli@latest init` (links the app to an Expo project and adds its project id to `app.json`)
2. Build a development build: `npx expo run:ios` / `npx expo run:android`, or `npx eas-cli@latest build --profile development`

Everything else works in Expo Go. Without push, the app still updates badges every 30 seconds and when it's reopened.

### 4. Web app

```bash
cd frontend
npm install
npm run dev
```

http://localhost:3000 (proxies `/api` to the backend on port 8000).

### Tests and checks

```bash
createdb parentshub_test
cd backend && .venv/bin/python -m pytest
```

```bash
cd mobile && npx tsc --noEmit && npx expo lint && npx expo-doctor
```

---

## API

Every endpoint except `/auth/*` needs `Authorization: Bearer <token>`.

### Auth and account
| Method | Endpoint | Description |
|---|---|---|
| POST | /auth/register | Create an account and send the email code |
| POST | /auth/verify-otp | Verify the code; returns `{ user, token }` |
| POST | /auth/resend-otp | Send a new code |
| POST | /auth/login | Returns `{ user, token }` |
| POST | /auth/logout | End this session |
| GET / PATCH | /me | Your profile; update display name, picture or kids' ages |
| DELETE | /me | Delete your account and everything it created (needs password) |
| POST / DELETE | /me/push-token | Register or remove this device for push |
| GET | /me/blocks | Parents you've blocked |

### People and safety
| Method | Endpoint | Description |
|---|---|---|
| GET | /users/{id} | Public profile |
| POST / DELETE | /users/{id}/block | Block or unblock |
| POST | /reports | Report a post, comment, user or message |

### Requests
| Method | Endpoint | Description |
|---|---|---|
| GET | /posts?radius=&lat=&lng= | Nearby open requests (live GPS if given, else home address) |
| GET | /posts?author_id= | One parent's open requests |
| POST | /posts | Create a request; notifies matching parents nearby |
| GET / PATCH / DELETE | /posts/{id} | Read; edit or delete (author only) |
| POST | /posts/{id}/comments | Comment |
| POST / DELETE | /posts/{id}/help | "I can help" / withdraw |
| POST | /posts/{id}/share | Count a share |
| POST | /posts/{id}/complete | Mark resolved, optionally with kudos + stars |

### Messages, notifications, stats
| Method | Endpoint | Description |
|---|---|---|
| GET | /conversations | Inbox: last message and unread count per person |
| GET | /messages/{other_id} | Conversation (marks it read) |
| POST | /messages | Send `{ to_id, content }` |
| GET | /notifications | Your notifications |
| PATCH | /notifications/{id}/read | Mark one read |
| POST | /notifications/read-all | Mark all read |
| GET | /stats?radius= | Active parents nearby + open requests |

---

## Moderation

Reports are stored in the `reports` table (`status = 'open'`). There's no admin screen yet. Review them with SQL, for example:

```sql
SELECT created_at, target_type, target_id, reason, details FROM reports WHERE status = 'open' ORDER BY created_at;
```

The App Store and Google Play require a way to act on reports, and a published contact address for users. Set both up before submitting.

## Deploying

[DEPLOYMENT.md](DEPLOYMENT.md) walks through hosting it for free: the database on Supabase, the backend on Render, sign-up emails through Brevo, and the mobile app as a website on Vercel that parents add to their home screen. The same backend serves the App Store and Google Play builds later (EAS: `npx eas-cli@latest build` / `submit`).

## Notes

- Addresses are geocoded with the US Census geocoder, falling back to OpenStreetMap Nominatim; signup fails if neither can find the address.
- Location in the mobile app is "while using the app" only, at city-block accuracy.
