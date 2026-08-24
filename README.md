# ParentsHub 👨‍👩‍👧‍👦

A hyperlocal parent-to-parent help network. Parents post requests (medicine runs, babysitting swaps, borrowed gear, quick questions) that notify nearby parents based on real geolocation and, optionally, kids' ages. Posts auto-expire based on urgency, and helpful parents earn kudos and a trust score.

|  |  |  |
|---|---|---|
| ![Feed](docs/screenshots/01-feed.jpg) | ![Create Request](docs/screenshots/02-create-post.jpg) | ![Post detail](docs/screenshots/03-post-detail.jpg) |
| ![Notifications](docs/screenshots/04-notifications.jpg) | ![Messages](docs/screenshots/05-messages.jpg) | ![Login](docs/screenshots/06-login.jpg) |

---

## Project Structure

```
parentshub/
├── backend/
│   ├── main.py            ← FastAPI app (PostgreSQL + PostGIS)
│   ├── requirements.txt
│   └── .env.example       ← SMTP creds for email verification (optional)
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── public/
    │   └── favicon.svg
    └── src/
        ├── main.jsx
        ├── App.jsx         ← Routes only — screens live in pages/
        ├── index.css
        ├── api/            ← Thin fetch wrappers per resource
        ├── context/        ← Auth, geolocation, toast providers
        ├── hooks/          ← usePolling, useZipLookup
        ├── layout/         ← AppShell, TopNav, sidebars
        ├── pages/          ← One file per route
        ├── components/     ← auth/, posts/, chat/, notifications/, profile/, stats/
        ├── ui/              ← Reusable primitives (Button, Card, Modal, ...)
        └── lib/            ← time/phone/avatar-color helpers
```

---

## Tech Stack

| Layer     | Technology                                  |
|-----------|----------------------------------------------|
| Frontend  | React 18, Vite, React Router, Tailwind CSS    |
| Backend   | Python 3.11+, FastAPI, Pydantic               |
| Database  | PostgreSQL + PostGIS (real geospatial queries)|
| Email     | Gmail SMTP (OTP email verification)           |
| API style | REST, JSON                                    |
| Icons     | Lucide React                                  |

---

## Setup & Running

### 1. Database (PostgreSQL + PostGIS)

```bash
createdb parentshub
psql -d parentshub -c "CREATE EXTENSION IF NOT EXISTS postgis;"
```

The backend creates all tables automatically on startup — no migration step needed.

### 2. Backend (FastAPI)

```bash
cd backend

python3 -m venv .venv
source .venv/bin/activate

pip install -r requirements.txt

# Optional: copy .env.example -> .env and fill in Gmail SMTP creds to actually
# send signup verification emails. Without it, OTP codes are just logged to
# the server console (and stored in the DB) so signup still works locally.
cp .env.example .env

# DATABASE_URL defaults to postgresql://$USER@localhost/parentshub — override if needed
uvicorn main:app --reload --port 8000
```

Backend: **http://localhost:8000** · API docs (Swagger): **http://localhost:8000/docs**

### 3. Frontend (React)

```bash
cd frontend
npm install
npm run dev
```

Frontend: **http://localhost:3000** (proxies `/api` to the backend on port 8000)

### Deploying it

See [DEPLOYMENT.md](DEPLOYMENT.md) for a free-tier setup (Vercel + Render + Supabase).

---

## API Endpoints

### Auth
| Method | Endpoint                | Description                                  |
|--------|--------------------------|-----------------------------------------------|
| POST   | /auth/register           | Create account, sends email OTP               |
| POST   | /auth/verify-otp         | Verify email with the 6-digit code            |
| POST   | /auth/resend-otp         | Resend a fresh OTP                            |
| POST   | /auth/login              | Login (requires verified email)               |
| GET    | /users/{id}              | Get public user profile                       |

### Posts
| Method | Endpoint                       | Description                                  |
|--------|----------------------------------|-----------------------------------------------|
| GET    | /posts?user_id=&radius=          | Get nearby, unexpired posts                   |
| POST   | /posts?user_id=                  | Create a post (notifies nearby matching users)|
| GET    | /posts/{id}                      | Get a single post with comments               |
| PATCH  | /posts/{id}?user_id=              | Edit a post (author only, before resolved)    |
| DELETE | /posts/{id}?user_id=              | Delete a post (author only)                   |
| POST   | /posts/{id}/comments              | Add a comment                                 |
| POST   | /posts/{id}/share?user_id=        | Share a post                                  |
| POST   | /posts/{id}/complete?user_id=     | Mark resolved, optionally give kudos          |

### Messages
| Method | Endpoint                     | Description                     |
|--------|------------------------------|----------------------------------|
| POST   | /messages                    | Send a direct message            |
| GET    | /messages/{user_id}/{other}  | Get chat history between two users |

### Notifications
| Method | Endpoint                     | Description                     |
|--------|------------------------------|----------------------------------|
| GET    | /notifications/{user_id}     | Get all notifications            |
| PATCH  | /notifications/{id}/read     | Mark a notification as read      |

### Stats & Health
| Method | Endpoint | Description                                  |
|--------|----------|-----------------------------------------------|
| GET    | /stats?user_id=&radius=  | Nearby active parents + open request count |
| GET    | /        | API status + user/post/message counts         |

---

## Features

- ✅ Email/password signup with OTP email verification
- ✅ Parent profiles with public kids' ages, trust score, and kudos count
- ✅ Real geospatial matching via PostGIS (`ST_DWithin`), with a ZIP-code fallback when a user has no precise geocode
- ✅ Create, edit, and delete posts with priority level (Emergency Medical, Important, General)
- ✅ **Posts expire based on urgency** — Emergency Medical: 24h, Important: 48h, General: 7 days
- ✅ Adjustable search radius per post (5–50 miles)
- ✅ Optional kid-age-range targeting — narrows who gets *notified*, without hiding the post from the general feed
- ✅ Comment threads, with kudos + star rating for whoever helped
- ✅ Direct 1:1 messaging, reachable from a post or directly from a user's profile
- ✅ Full notification system (new post, comment, kudos, message) with deep links back to the relevant post or conversation
- ✅ Live nearby-community stats sidebar (parents nearby, open requests)
- ✅ Share posts

---

## Notes

- Location resolves via the US Census geocoder, falling back to Nominatim (OpenStreetMap) for addresses the Census API can't match; signup fails if neither can geocode the address.
- SMTP is optional for local dev — without credentials configured, `send_otp_email` logs a warning and skips sending, but the OTP is still generated and stored, so you can read it straight from the `users` table to complete signup.
