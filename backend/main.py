from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, List, Literal
from contextlib import contextmanager, asynccontextmanager
from concurrent.futures import ThreadPoolExecutor
import uuid
import time
import httpx
import psycopg2
import psycopg2.extras
import psycopg2.pool
import os
import re
import json
import hashlib
import hmac
import secrets
import smtplib
from email.mime.text import MIMEText
from email_validator import validate_email, EmailNotValidError
from dotenv import load_dotenv

load_dotenv()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="ParentsHub API", lifespan=lifespan)

# Auth is a bearer token in the Authorization header (no cookies), so any origin
# may call the API but credentials are never sent implicitly.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─────────────────────────────────────────────
# CONFIG
# ─────────────────────────────────────────────

DB_URL = os.getenv("DATABASE_URL", f"postgresql://{os.getenv('USER', 'postgres')}@localhost/parentshub")
_pool: psycopg2.pool.ThreadedConnectionPool = None

MILES_TO_METERS = 1609.34

PRIORITIES = ("Emergency Medical", "Important", "General")
Priority = Literal["Emergency Medical", "Important", "General"]

# How long a post stays visible, based on urgency — emergencies churn fast,
# general questions can sit for a week without going stale.
PRIORITY_EXPIRY_MS = {
    "Emergency Medical": 24 * 60 * 60 * 1000,
    "Important": 48 * 60 * 60 * 1000,
    "General": 7 * 24 * 60 * 60 * 1000,
}

SMTP_EMAIL = os.getenv("SMTP_EMAIL")
SMTP_APP_PASSWORD = os.getenv("SMTP_APP_PASSWORD")
# Brevo's email API (free: 300 emails/day) sends over HTTPS, which works on hosts
# like Render's free plan that block outgoing SMTP. When set, it's used instead of SMTP.
BREVO_API_KEY = os.getenv("BREVO_API_KEY")
EMAIL_FROM = os.getenv("EMAIL_FROM") or SMTP_EMAIL
OTP_TTL_MS = 15 * 60 * 1000
OTP_MAX_ATTEMPTS = 5

EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"
PUSH_ENABLED = os.getenv("PUSH_ENABLED", "1") == "1"
_push_executor = ThreadPoolExecutor(max_workers=4)

# ─────────────────────────────────────────────
# DATABASE
# ─────────────────────────────────────────────

def get_pool():
    global _pool
    if _pool is None:
        _pool = psycopg2.pool.ThreadedConnectionPool(
            1, 10, DB_URL,
            cursor_factory=psycopg2.extras.RealDictCursor,
            # Hosted databases drop idle connections; keepalives notice that sooner.
            keepalives=1, keepalives_idle=30, keepalives_interval=10, keepalives_count=3,
        )
    return _pool


@contextmanager
def get_db():
    pool = get_pool()
    conn = pool.getconn()
    if conn.closed:
        # The server closed this one while it sat idle in the pool; use a fresh one.
        pool.putconn(conn, close=True)
        conn = pool.getconn()
    broken = False
    try:
        yield conn
        conn.commit()
    except (psycopg2.OperationalError, psycopg2.InterfaceError):
        broken = True
        raise
    except Exception:
        conn.rollback()
        raise
    finally:
        pool.putconn(conn, close=broken or bool(conn.closed))


def init_db():
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("CREATE EXTENSION IF NOT EXISTS postgis;")
            cur.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id          UUID PRIMARY KEY,
                    name        TEXT NOT NULL,
                    email       TEXT UNIQUE NOT NULL,
                    display_name TEXT NOT NULL,
                    password    TEXT NOT NULL,
                    phone       TEXT DEFAULT '',
                    profile_picture TEXT DEFAULT '👤',
                    address     TEXT DEFAULT '',
                    city        TEXT NOT NULL,
                    state       TEXT NOT NULL,
                    zip         TEXT NOT NULL,
                    location    GEOMETRY(POINT, 4326),
                    kids        JSONB DEFAULT '[]',
                    trust_score FLOAT DEFAULT 5.0,
                    kudos_count INT DEFAULT 0,
                    created_at  BIGINT NOT NULL,
                    last_active_at BIGINT NOT NULL DEFAULT 0
                );
            """)
            cur.execute("CREATE INDEX IF NOT EXISTS users_location_gist ON users USING GIST(location);")
            cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS last_active_at BIGINT NOT NULL DEFAULT 0;")
            cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;")
            cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS verify_token TEXT;")
            cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS verify_code_expires_at BIGINT;")
            cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS verify_attempts INT NOT NULL DEFAULT 0;")

            cur.execute("""
                CREATE TABLE IF NOT EXISTS posts (
                    id          UUID PRIMARY KEY,
                    author_id   UUID NOT NULL REFERENCES users(id),
                    content     TEXT NOT NULL,
                    priority    TEXT NOT NULL,
                    radius      INT NOT NULL,
                    tags        JSONB DEFAULT '[]',
                    age_range   JSONB,
                    comments    JSONB DEFAULT '[]',
                    shares      INT DEFAULT 0,
                    completed   BOOLEAN DEFAULT FALSE,
                    kudos_user_id UUID REFERENCES users(id),
                    kudos_stars INT,
                    created_at  BIGINT NOT NULL,
                    expires_at  BIGINT NOT NULL
                );
            """)
            cur.execute("ALTER TABLE posts ADD COLUMN IF NOT EXISTS kudos_stars INT;")
            # Parents who tapped "I can help" (public user snapshots, like comments).
            cur.execute("ALTER TABLE posts ADD COLUMN IF NOT EXISTS helpers JSONB NOT NULL DEFAULT '[]';")

            cur.execute("""
                CREATE TABLE IF NOT EXISTS messages (
                    id         UUID PRIMARY KEY,
                    from_id    UUID NOT NULL REFERENCES users(id),
                    to_id      UUID NOT NULL REFERENCES users(id),
                    content    TEXT NOT NULL,
                    created_at BIGINT NOT NULL
                );
            """)
            cur.execute("ALTER TABLE messages ADD COLUMN IF NOT EXISTS read_at BIGINT;")
            cur.execute("CREATE INDEX IF NOT EXISTS messages_pair_idx ON messages (from_id, to_id, created_at);")

            cur.execute("""
                CREATE TABLE IF NOT EXISTS notifications (
                    id         UUID PRIMARY KEY,
                    user_id    UUID NOT NULL REFERENCES users(id),
                    type       TEXT NOT NULL,
                    content    TEXT NOT NULL,
                    post_id    UUID,
                    created_at BIGINT NOT NULL,
                    read       BOOLEAN DEFAULT FALSE
                );
            """)
            cur.execute("ALTER TABLE notifications ADD COLUMN IF NOT EXISTS related_user_id UUID;")

            # Login sessions: only a SHA-256 of each token is stored, so a DB leak
            # doesn't hand out working tokens.
            cur.execute("""
                CREATE TABLE IF NOT EXISTS sessions (
                    token_hash   TEXT PRIMARY KEY,
                    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    created_at   BIGINT NOT NULL,
                    last_used_at BIGINT NOT NULL
                );
            """)
            cur.execute("""
                CREATE TABLE IF NOT EXISTS push_tokens (
                    token      TEXT PRIMARY KEY,
                    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    platform   TEXT NOT NULL DEFAULT '',
                    created_at BIGINT NOT NULL
                );
            """)
            cur.execute("""
                CREATE TABLE IF NOT EXISTS blocks (
                    blocker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    blocked_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    created_at BIGINT NOT NULL,
                    PRIMARY KEY (blocker_id, blocked_id)
                );
            """)
            cur.execute("""
                CREATE TABLE IF NOT EXISTS reports (
                    id          UUID PRIMARY KEY,
                    reporter_id UUID REFERENCES users(id) ON DELETE SET NULL,
                    target_type TEXT NOT NULL,
                    target_id   TEXT NOT NULL,
                    reason      TEXT NOT NULL,
                    details     TEXT NOT NULL DEFAULT '',
                    status      TEXT NOT NULL DEFAULT 'open',
                    created_at  BIGINT NOT NULL
                );
            """)

# ─────────────────────────────────────────────
# HELPERS
# ─────────────────────────────────────────────

def make_id() -> str:
    return str(uuid.uuid4())


def now_ts() -> int:
    return int(time.time() * 1000)


def is_uuid(value: str) -> bool:
    try:
        uuid.UUID(str(value))
        return True
    except ValueError:
        return False


def require_uuid(value: str, what: str = "Item"):
    if not is_uuid(value):
        raise HTTPException(status_code=404, detail=f"{what} not found.")


def _parse_json(val, default):
    if val is None:
        return default
    return val if isinstance(val, (list, dict)) else json.loads(val)

# ── Passwords ──

def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return f"scrypt${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> tuple:
    """Returns (matches, needs_rehash). Accounts created before hashing was added
    still hold plain text; they match once and are upgraded on that login."""
    if stored.startswith("scrypt$"):
        _, salt_hex, digest_hex = stored.split("$")
        digest = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt_hex), n=2**14, r=8, p=1)
        return hmac.compare_digest(digest.hex(), digest_hex), False
    matches = hmac.compare_digest(password.encode(), stored.encode())
    return matches, matches

# ── Sessions ──

def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def create_session(cur, user_id: str) -> str:
    token = secrets.token_urlsafe(32)
    ts = now_ts()
    cur.execute(
        "INSERT INTO sessions (token_hash, user_id, created_at, last_used_at) VALUES (%s, %s, %s, %s)",
        (_hash_token(token), user_id, ts, ts),
    )
    return token


def _bearer(authorization: Optional[str]) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Please log in.")
    return authorization.split(" ", 1)[1].strip()


def current_user(authorization: Optional[str] = Header(None)) -> dict:
    """FastAPI dependency: the logged-in user's full row, from the bearer token."""
    token = _bearer(authorization)
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
                   WHERE s.token_hash = %s""",
                (_hash_token(token),),
            )
            user = cur.fetchone()
            if not user:
                raise HTTPException(status_code=401, detail="Your session has expired. Please log in again.")
            ts = now_ts()
            cur.execute("UPDATE sessions SET last_used_at = %s WHERE token_hash = %s", (ts, _hash_token(token)))
            cur.execute("UPDATE users SET last_active_at = %s WHERE id = %s", (ts, user["id"]))
    user["id"] = str(user["id"])
    return user

# ── Email ──

def generate_otp() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def send_otp_email(to_email: str, display_name: str, code: str) -> bool:
    """Sends a 6-digit verification code, through Brevo's API if BREVO_API_KEY is set,
    otherwise through Gmail SMTP. Returns False (without raising) if neither is set up
    or sending fails, so registration never hard-fails on an email outage; the account
    just stays unverified until the code is resent."""
    subject = "Your ParentsHub verification code"
    body = (
        f"Hi {display_name},\n\n"
        f"Welcome to ParentsHub! Your verification code is:\n\n"
        f"    {code}\n\n"
        f"Enter this code in the app to verify your email. It expires in 15 minutes.\n\n"
        f"If you didn't sign up for ParentsHub, you can ignore this email."
    )
    if BREVO_API_KEY and EMAIL_FROM:
        try:
            res = httpx.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={"api-key": BREVO_API_KEY, "accept": "application/json"},
                json={
                    "sender": {"name": "ParentsHub", "email": EMAIL_FROM},
                    "to": [{"email": to_email, "name": display_name}],
                    "subject": subject,
                    "textContent": body,
                },
                timeout=10,
            )
            if res.status_code >= 300:
                print(f"WARNING: Brevo refused the email to {to_email}: {res.status_code} {res.text[:200]}")
                return False
            return True
        except httpx.HTTPError as e:
            print(f"WARNING: failed to send verification email to {to_email}: {e}")
            return False
    if not SMTP_EMAIL or not SMTP_APP_PASSWORD:
        print("WARNING: no email service set up (BREVO_API_KEY or SMTP_EMAIL/SMTP_APP_PASSWORD) — skipping verification email.")
        return False
    msg = MIMEText(body)
    msg["Subject"] = subject
    msg["From"] = SMTP_EMAIL
    msg["To"] = to_email
    try:
        with smtplib.SMTP("smtp.gmail.com", 587, timeout=10) as server:
            server.starttls()
            server.login(SMTP_EMAIL, SMTP_APP_PASSWORD)
            server.sendmail(SMTP_EMAIL, [to_email], msg.as_string())
        return True
    except Exception as e:
        print(f"WARNING: failed to send verification email to {to_email}: {e}")
        return False

# ── Geocoding ──

def _get_with_retry(client: httpx.Client, url: str, params: dict, retries: int = 1):
    """GET with one retry on transient failures (timeout/connection error/429).
    A clean 200 — even with zero results — is a real answer and is never retried."""
    for attempt in range(retries + 1):
        try:
            res = client.get(url, params=params)
            if res.status_code == 429 and attempt < retries:
                time.sleep(1)
                continue
            return res
        except (httpx.TimeoutException, httpx.TransportError):
            if attempt < retries:
                time.sleep(1)
                continue
            return None
    return None


def geocode_census(address: str, city: str, state: str, zip_code: str) -> Optional[tuple]:
    """(lat, lng) for a full street address via the US Census Bureau geocoder.
    Free, no API key, and accurate for standard US house-number addresses."""
    query = ", ".join(p for p in [address, city, state, zip_code] if p)
    if not query:
        return None
    try:
        with httpx.Client(timeout=5) as client:
            res = _get_with_retry(
                client,
                "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress",
                {"address": query, "benchmark": "Public_AR_Current", "format": "json"},
            )
            if res is not None and res.status_code == 200:
                matches = res.json().get("result", {}).get("addressMatches", [])
                if matches:
                    coords = matches[0]["coordinates"]
                    return float(coords["y"]), float(coords["x"])
    except Exception:
        pass
    return None


def geocode_nominatim(address: str, city: str, state: str, zip_code: str) -> Optional[tuple]:
    """(lat, lng) via OpenStreetMap Nominatim. Handles landmark/business names
    that the Census geocoder rejects, but is less reliable for exact house numbers."""
    query = ", ".join(p for p in [address, city, state, zip_code] if p)
    if not query:
        return None
    try:
        # Nominatim's usage policy requires a descriptive User-Agent or requests get blocked.
        with httpx.Client(timeout=5, headers={"User-Agent": "ParentsHub/1.0"}) as client:
            res = _get_with_retry(
                client,
                "https://nominatim.openstreetmap.org/search",
                {"q": query, "format": "json", "limit": 1, "countrycodes": "us"},
            )
            if res is not None and res.status_code == 200:
                results = res.json()
                if results:
                    return float(results[0]["lat"]), float(results[0]["lon"])
    except Exception:
        pass
    return None


def geocode_zip(state: str, zip_code: str) -> Optional[tuple]:
    """(lat, lng) of a US ZIP code's center via zippopotam.us (the same free service
    the apps use to fill in city and state). None if the ZIP is unknown or belongs
    to a different state, which usually means a typo."""
    if not re.fullmatch(r"\d{5}", zip_code or ""):
        return None
    try:
        res = httpx.get(f"https://api.zippopotam.us/us/{zip_code}", timeout=5)
        if res.status_code != 200:
            return None
        place = res.json()["places"][0]
        if state and place.get("state abbreviation", "").upper() != state.strip().upper():
            return None
        return float(place["latitude"]), float(place["longitude"])
    except Exception:
        return None


def geocode_address(address: str, city: str, state: str, zip_code: str) -> Optional[tuple]:
    """Where a parent lives, as precisely as the free map data allows:
    1. the exact address (Census, then OpenStreetMap),
    2. the street without the house number, for houses too new to be mapped,
    3. the center of the ZIP code, for streets too new to be mapped.
    Other parents only ever see the city and a distance rounded to half a mile, so a
    ZIP-level location still matches people sensibly. Returns None only when even
    the ZIP can't be found, which callers reject as a likely typo."""
    exact = geocode_census(address, city, state, zip_code) or geocode_nominatim(address, city, state, zip_code)
    if exact:
        return exact
    street = re.sub(r"^\s*\d+[A-Za-z]?\s+", "", address or "")
    if street and street != address:
        on_street = geocode_nominatim(street, city, state, zip_code)
        if on_street:
            return on_street
    return geocode_zip(state, zip_code)

# ── Location ──

def origin_sql(user_location, lat: Optional[float], lng: Optional[float]) -> tuple:
    """SQL for the point distances are measured from — live GPS if given, else the
    user's saved home location — plus its params. (None, []) if neither exists."""
    if lat is not None and lng is not None:
        return "ST_SetSRID(ST_MakePoint(%s, %s), 4326)", [lng, lat]
    if user_location is not None:
        return "%s::geometry", [user_location]
    return None, []


def round_distance(meters: Optional[float]) -> Optional[float]:
    """Distances are shown rounded to the nearest half mile (never below 0.5) so a
    post never reveals exactly where its author lives."""
    if meters is None:
        return None
    miles = meters / MILES_TO_METERS
    return max(0.5, round(miles * 2) / 2)

# ── Blocking ──

def blocked_clause(alias: str) -> str:
    """SQL fragment excluding users that the viewer blocked or that blocked the viewer.
    Takes two params: viewer id, viewer id."""
    return (
        f"NOT EXISTS (SELECT 1 FROM blocks b WHERE "
        f"(b.blocker_id = %s AND b.blocked_id = {alias}.id) OR "
        f"(b.blocker_id = {alias}.id AND b.blocked_id = %s))"
    )


def is_blocked_between(cur, a: str, b: str) -> bool:
    cur.execute(
        """SELECT 1 FROM blocks WHERE (blocker_id = %s AND blocked_id = %s)
                                   OR (blocker_id = %s AND blocked_id = %s)""",
        (a, b, b, a),
    )
    return cur.fetchone() is not None

# ── Serialisation ──

def row_to_user_public(row: dict) -> dict:
    return {
        "id": str(row["id"]),
        "display_name": row["display_name"],
        "profile_picture": row["profile_picture"],
        "location": {"city": row["city"], "state": row["state"]},
        "kids": _parse_json(row["kids"], []),
        "trust_score": row["trust_score"],
        "kudos_count": row["kudos_count"],
    }


def row_to_me(row: dict) -> dict:
    """The logged-in user's own profile: public fields plus private ones only they see."""
    me = row_to_user_public(row)
    me.update({
        "name": row["name"],
        "email": row["email"],
        "phone": row["phone"],
        "location": {"city": row["city"], "state": row["state"], "zip": row["zip"]},
    })
    return me


POST_COLUMNS = """
    p.id            AS post_id,
    p.author_id,
    p.content, p.priority, p.radius, p.tags, p.age_range,
    p.comments, p.helpers, p.shares, p.completed, p.kudos_user_id, p.kudos_stars,
    p.created_at    AS post_created_at,
    p.expires_at,
    u.id            AS author_user_id,
    u.display_name, u.profile_picture, u.city, u.state,
    u.kids, u.trust_score, u.kudos_count,
    ku.id               AS kudos_id,
    ku.display_name     AS kudos_display_name,
    ku.profile_picture  AS kudos_profile_picture,
    ku.city             AS kudos_city,
    ku.state            AS kudos_state,
    ku.kids             AS kudos_kids,
    ku.trust_score      AS kudos_trust,
    ku.kudos_count      AS kudos_kudos_count
"""
POST_FROM = " FROM posts p JOIN users u ON p.author_id = u.id LEFT JOIN users ku ON p.kudos_user_id = ku.id"


def row_to_post(row: dict, viewer_id: Optional[str] = None) -> dict:
    kudos = None
    if row.get("kudos_id"):
        kudos = {
            "id": str(row["kudos_id"]),
            "display_name": row["kudos_display_name"],
            "profile_picture": row["kudos_profile_picture"],
            "location": {"city": row["kudos_city"], "state": row["kudos_state"]},
            "kids": _parse_json(row["kudos_kids"], []),
            "trust_score": row["kudos_trust"],
            "kudos_count": row["kudos_kudos_count"],
        }
    helpers = _parse_json(row.get("helpers"), [])
    return {
        "id": str(row["post_id"]),
        "author": {
            "id": str(row["author_user_id"]),
            "display_name": row["display_name"],
            "profile_picture": row["profile_picture"],
            "location": {"city": row["city"], "state": row["state"]},
            "kids": _parse_json(row["kids"], []),
            "trust_score": row["trust_score"],
            "kudos_count": row["kudos_count"],
        },
        "content": row["content"],
        "priority": row["priority"],
        "radius": row["radius"],
        "tags": _parse_json(row["tags"], []),
        "age_range": _parse_json(row["age_range"], None),
        "comments": _parse_json(row["comments"], []),
        "helpers": helpers,
        "i_can_help": bool(viewer_id) and any(h["id"] == viewer_id for h in helpers),
        "shares": row["shares"],
        "completed": row["completed"],
        "kudos": kudos,
        "kudos_stars": row.get("kudos_stars"),
        # Distance from the viewer; meaningless (and hidden) on their own posts.
        "distance_miles": None if viewer_id == str(row["author_user_id"]) else round_distance(row.get("distance_m")),
        "created_at": row["post_created_at"],
        "expires_at": row["expires_at"],
    }


def _fetch_post(cur, post_id: str, viewer: Optional[dict] = None):
    """A single post. With a viewer, also its rounded distance from the viewer's home."""
    if viewer is not None and viewer.get("location") is not None:
        cur.execute(
            f"SELECT {POST_COLUMNS}, ST_Distance(geography(u.location), geography(%s::geometry)) AS distance_m"
            f"{POST_FROM} WHERE p.id = %s",
            (viewer["location"], post_id),
        )
    else:
        cur.execute(f"SELECT {POST_COLUMNS}{POST_FROM} WHERE p.id = %s", (post_id,))
    return cur.fetchone()

# ── Notifications + push ──

def send_expo_push(messages: List[dict]):
    """Delivers push notifications through Expo's push service. Runs off the request
    thread; failures are logged, never raised. Tokens Expo reports as no longer
    registered (app deleted, permission revoked) are removed."""
    if not messages:
        return
    try:
        with httpx.Client(timeout=10) as client:
            res = client.post(EXPO_PUSH_URL, json=messages, headers={"Accept": "application/json"})
        tickets = res.json().get("data", []) if res.status_code == 200 else []
        dead = [
            m["to"] for m, t in zip(messages, tickets)
            if t.get("status") == "error" and t.get("details", {}).get("error") == "DeviceNotRegistered"
        ]
        if dead:
            with get_db() as conn:
                with conn.cursor() as cur:
                    cur.execute("DELETE FROM push_tokens WHERE token = ANY(%s)", (dead,))
    except Exception as e:
        print(f"WARNING: push delivery failed: {e}")


def dispatch_push(messages: List[dict]):
    if PUSH_ENABLED and messages:
        _push_executor.submit(send_expo_push, messages)


def add_notification(cur, user_id: str, type: str, content: str,
                     post_id: Optional[str] = None, related_user_id: Optional[str] = None,
                     urgent: bool = False) -> List[dict]:
    """Stores an in-app notification and returns the push messages for it. Callers
    hand the returned list to dispatch_push() once their transaction has committed."""
    notif_id = make_id()
    cur.execute(
        """INSERT INTO notifications (id, user_id, type, content, post_id, related_user_id, created_at, read)
           VALUES (%s, %s, %s, %s, %s, %s, %s, FALSE)""",
        (notif_id, user_id, type, content, post_id, related_user_id, now_ts()),
    )
    cur.execute("SELECT token FROM push_tokens WHERE user_id = %s", (user_id,))
    return [
        {
            "to": r["token"],
            "title": "🚨 Emergency nearby" if urgent else "ParentsHub",
            "body": content,
            "sound": "default",
            "priority": "high" if urgent else "default",
            "channelId": "emergency" if urgent else "default",
            "data": {
                "notification_id": notif_id,
                "type": type,
                "post_id": post_id,
                "related_user_id": related_user_id,
            },
        }
        for r in cur.fetchall()
    ]

# ─────────────────────────────────────────────
# REQUEST MODELS
# ─────────────────────────────────────────────

class Kid(BaseModel):
    age: int = Field(ge=0, le=25)

class Location(BaseModel):
    address: str = ""
    city: str
    state: str
    zip: str

class RegisterRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: str
    display_name: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=8, max_length=200)
    phone: str = ""
    profile_picture: str = "👤"
    location: Location
    kids: List[Kid] = []

class LoginRequest(BaseModel):
    email: str
    password: str

class VerifyOtpRequest(BaseModel):
    email: str
    code: str

class ResendOtpRequest(BaseModel):
    email: str

class UpdateMeRequest(BaseModel):
    display_name: Optional[str] = Field(default=None, min_length=1, max_length=50)
    profile_picture: Optional[str] = Field(default=None, max_length=16)
    kids: Optional[List[Kid]] = None

class DeleteMeRequest(BaseModel):
    password: str

class PushTokenRequest(BaseModel):
    token: str = Field(min_length=1, max_length=300)
    platform: str = ""

class PostRequest(BaseModel):
    content: str = Field(min_length=1, max_length=500)
    priority: Priority
    radius: int = Field(ge=1, le=50)
    tags: List[str] = []
    age_range: Optional[List[int]] = None

class CommentRequest(BaseModel):
    content: str = Field(min_length=1, max_length=1000)

class CompleteRequest(BaseModel):
    kudos_user_id: Optional[str] = None
    stars: int = Field(default=5, ge=1, le=5)

class MessageRequest(BaseModel):
    to_id: str
    content: str = Field(min_length=1, max_length=2000)

class ReportRequest(BaseModel):
    target_type: Literal["post", "comment", "user", "message"]
    target_id: str = Field(min_length=1, max_length=100)
    reason: Literal["spam", "harassment", "inappropriate", "unsafe", "scam", "other"]
    details: str = Field(default="", max_length=1000)


def _normalize_email(email: str) -> str:
    try:
        return validate_email(email, check_deliverability=False).normalized
    except EmailNotValidError:
        return email.strip()

# ─────────────────────────────────────────────
# AUTH ROUTES
# ─────────────────────────────────────────────

@app.post("/auth/register")
def register(req: RegisterRequest):
    try:
        # check_deliverability performs a DNS MX lookup so typo domains (e.g. "gmial.com") are rejected.
        req.email = validate_email(req.email, check_deliverability=True).normalized
    except EmailNotValidError as e:
        raise HTTPException(status_code=400, detail=f"Invalid email address: {e}")

    coords = geocode_address(req.location.address, req.location.city, req.location.state, req.location.zip)
    if not coords:
        raise HTTPException(
            status_code=400,
            detail="We couldn't verify this address. Please check the street address, city, state, and ZIP and try again.",
        )
    lat, lng = coords

    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 FROM users WHERE email = %s", (req.email,))
            if cur.fetchone():
                raise HTTPException(status_code=400, detail="Email already registered.")

            user_id = make_id()
            otp_code = generate_otp()
            ts = now_ts()
            cur.execute(
                """INSERT INTO users
                   (id, name, email, display_name, password, phone, profile_picture,
                    address, city, state, zip, location, kids, trust_score, kudos_count,
                    created_at, last_active_at, verify_token, verify_code_expires_at)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,
                           ST_SetSRID(ST_MakePoint(%s,%s),4326),
                           %s,%s,%s,%s,%s,%s,%s)""",
                (user_id, req.name, req.email, req.display_name, hash_password(req.password),
                 req.phone, req.profile_picture, req.location.address,
                 req.location.city, req.location.state, req.location.zip,
                 lng, lat,
                 json.dumps([k.model_dump() for k in req.kids]),
                 5.0, 0, ts, ts, otp_code, ts + OTP_TTL_MS),
            )

    email_sent = send_otp_email(req.email, req.display_name, otp_code)
    return {"email_sent": email_sent}


@app.post("/auth/verify-otp")
def verify_otp(req: VerifyOtpRequest):
    """Verifies the email code and logs the user in, returning a session token."""
    email = _normalize_email(req.email)
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM users WHERE email = %s", (email,))
            user = cur.fetchone()
            if not user:
                raise HTTPException(status_code=404, detail="User not found.")
            if not user["email_verified"]:
                if user["verify_attempts"] >= OTP_MAX_ATTEMPTS:
                    raise HTTPException(status_code=429, detail="Too many wrong codes. Request a new one.")
                if not user["verify_code_expires_at"] or now_ts() > user["verify_code_expires_at"]:
                    raise HTTPException(status_code=400, detail="This code has expired. Request a new one.")
                if not user["verify_token"] or not hmac.compare_digest(user["verify_token"], req.code.strip()):
                    cur.execute("UPDATE users SET verify_attempts = verify_attempts + 1 WHERE id = %s", (user["id"],))
                    conn.commit()
                    raise HTTPException(status_code=400, detail="Incorrect verification code.")
                cur.execute(
                    """UPDATE users SET email_verified = TRUE, verify_token = NULL,
                       verify_code_expires_at = NULL, verify_attempts = 0 WHERE id = %s""",
                    (user["id"],),
                )
            else:
                # Already verified: the code alone must not hand out a session.
                raise HTTPException(status_code=400, detail="This email is already verified. Please log in.")
            token = create_session(cur, str(user["id"]))
    return {"verified": True, "user": row_to_me(user), "token": token}


@app.post("/auth/resend-otp")
def resend_otp(req: ResendOtpRequest):
    email = _normalize_email(req.email)
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM users WHERE email = %s", (email,))
            user = cur.fetchone()
            if not user:
                raise HTTPException(status_code=404, detail="User not found.")
            if user["email_verified"]:
                return {"verified": True}
            otp_code = generate_otp()
            cur.execute(
                "UPDATE users SET verify_token = %s, verify_code_expires_at = %s, verify_attempts = 0 WHERE id = %s",
                (otp_code, now_ts() + OTP_TTL_MS, user["id"]),
            )
    email_sent = send_otp_email(email, user["display_name"], otp_code)
    return {"email_sent": email_sent}


@app.post("/auth/login")
def login(req: LoginRequest):
    email = _normalize_email(req.email)
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM users WHERE email = %s", (email,))
            user = cur.fetchone()
            matches, needs_rehash = verify_password(req.password, user["password"]) if user else (False, False)
            if not matches:
                raise HTTPException(status_code=401, detail="Invalid email or password.")
            if not user["email_verified"]:
                raise HTTPException(
                    status_code=403,
                    detail="Please verify your email before logging in. Check your inbox for the verification code.",
                )
            if needs_rehash:
                cur.execute("UPDATE users SET password = %s WHERE id = %s", (hash_password(req.password), user["id"]))
            cur.execute("UPDATE users SET last_active_at = %s WHERE id = %s", (now_ts(), user["id"]))
            token = create_session(cur, str(user["id"]))
    return {"user": row_to_me(user), "token": token}


@app.post("/auth/logout")
def logout(authorization: Optional[str] = Header(None)):
    token = _bearer(authorization)
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM sessions WHERE token_hash = %s", (_hash_token(token),))
    return {"logged_out": True}

# ─────────────────────────────────────────────
# ME
# ─────────────────────────────────────────────

@app.get("/me")
def get_me(me: dict = Depends(current_user)):
    return row_to_me(me)


@app.patch("/me")
def update_me(req: UpdateMeRequest, me: dict = Depends(current_user)):
    fields, params = [], []
    if req.display_name is not None:
        fields.append("display_name = %s"); params.append(req.display_name.strip())
    if req.profile_picture is not None:
        fields.append("profile_picture = %s"); params.append(req.profile_picture)
    if req.kids is not None:
        fields.append("kids = %s"); params.append(json.dumps([k.model_dump() for k in req.kids]))
    with get_db() as conn:
        with conn.cursor() as cur:
            if fields:
                cur.execute(f"UPDATE users SET {', '.join(fields)} WHERE id = %s", (*params, me["id"]))
            cur.execute("SELECT * FROM users WHERE id = %s", (me["id"],))
            row = cur.fetchone()
    return row_to_me(row)


@app.delete("/me")
def delete_me(req: DeleteMeRequest, me: dict = Depends(current_user)):
    """Permanently deletes the account and everything it created: posts, messages,
    notifications, comments and "I can help" offers on other parents' posts."""
    matches, _ = verify_password(req.password, me["password"])
    if not matches:
        raise HTTPException(status_code=401, detail="Incorrect password.")
    uid = me["id"]
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM posts WHERE author_id = %s", (uid,))
            own_posts = [str(r["id"]) for r in cur.fetchall()]
            if own_posts:
                cur.execute("DELETE FROM notifications WHERE post_id = ANY(%s::uuid[])", (own_posts,))
            cur.execute("DELETE FROM notifications WHERE user_id = %s OR related_user_id = %s", (uid, uid))
            cur.execute("DELETE FROM messages WHERE from_id = %s OR to_id = %s", (uid, uid))
            cur.execute("UPDATE posts SET kudos_user_id = NULL WHERE kudos_user_id = %s", (uid,))
            cur.execute("DELETE FROM posts WHERE author_id = %s", (uid,))
            for col in ("comments", "helpers"):
                cur.execute(
                    f"""UPDATE posts SET {col} = COALESCE(
                            (SELECT jsonb_agg(c) FROM jsonb_array_elements({col}) c
                             WHERE c->'author'->>'id' IS DISTINCT FROM %s AND c->>'id' IS DISTINCT FROM %s),
                            '[]'::jsonb)
                        WHERE {col}::text LIKE %s""",
                    (uid, uid, f"%{uid}%"),
                )
            cur.execute("DELETE FROM users WHERE id = %s", (uid,))
    return {"deleted": True}


@app.post("/me/push-token")
def register_push_token(req: PushTokenRequest, me: dict = Depends(current_user)):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """INSERT INTO push_tokens (token, user_id, platform, created_at) VALUES (%s, %s, %s, %s)
                   ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform""",
                (req.token, me["id"], req.platform, now_ts()),
            )
    return {"registered": True}


@app.delete("/me/push-token")
def remove_push_token(req: PushTokenRequest, me: dict = Depends(current_user)):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM push_tokens WHERE token = %s AND user_id = %s", (req.token, me["id"]))
    return {"removed": True}

# ─────────────────────────────────────────────
# USERS, BLOCKING, REPORTS
# ─────────────────────────────────────────────

@app.get("/users/{user_id}")
def get_user(user_id: str, me: dict = Depends(current_user)):
    require_uuid(user_id, "User")
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM users WHERE id = %s", (user_id,))
            user = cur.fetchone()
            if not user:
                raise HTTPException(status_code=404, detail="User not found.")
            cur.execute("SELECT 1 FROM blocks WHERE blocker_id = %s AND blocked_id = %s", (me["id"], user_id))
            blocked_by_me = cur.fetchone() is not None
            cur.execute("SELECT 1 FROM blocks WHERE blocker_id = %s AND blocked_id = %s", (user_id, me["id"]))
            if cur.fetchone():
                raise HTTPException(status_code=404, detail="User not found.")
    return {**row_to_user_public(user), "blocked_by_me": blocked_by_me}


@app.get("/me/blocks")
def list_blocks(me: dict = Depends(current_user)):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """SELECT u.* FROM blocks b JOIN users u ON u.id = b.blocked_id
                   WHERE b.blocker_id = %s ORDER BY b.created_at DESC""",
                (me["id"],),
            )
            rows = cur.fetchall()
    return [row_to_user_public(r) for r in rows]


@app.post("/users/{user_id}/block")
def block_user(user_id: str, me: dict = Depends(current_user)):
    require_uuid(user_id, "User")
    if user_id == me["id"]:
        raise HTTPException(status_code=400, detail="You can't block yourself.")
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 FROM users WHERE id = %s", (user_id,))
            if not cur.fetchone():
                raise HTTPException(status_code=404, detail="User not found.")
            cur.execute(
                "INSERT INTO blocks (blocker_id, blocked_id, created_at) VALUES (%s, %s, %s) ON CONFLICT DO NOTHING",
                (me["id"], user_id, now_ts()),
            )
            # Their pending "I can help" offers on my posts go away too.
            cur.execute(
                """UPDATE posts SET helpers = COALESCE(
                       (SELECT jsonb_agg(h) FROM jsonb_array_elements(helpers) h WHERE h->>'id' <> %s), '[]'::jsonb)
                   WHERE author_id = %s""",
                (user_id, me["id"]),
            )
    return {"blocked": True}


@app.delete("/users/{user_id}/block")
def unblock_user(user_id: str, me: dict = Depends(current_user)):
    require_uuid(user_id, "User")
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM blocks WHERE blocker_id = %s AND blocked_id = %s", (me["id"], user_id))
    return {"blocked": False}


@app.post("/reports")
def create_report(req: ReportRequest, me: dict = Depends(current_user)):
    """Stores a report for the moderators. Reviewing reports happens outside the app
    (see README → Moderation)."""
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """INSERT INTO reports (id, reporter_id, target_type, target_id, reason, details, created_at)
                   VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                (make_id(), me["id"], req.target_type, req.target_id, req.reason, req.details, now_ts()),
            )
    return {"reported": True}

# ─────────────────────────────────────────────
# POST ROUTES
# ─────────────────────────────────────────────

@app.get("/posts")
def get_posts(radius: int = 50, lat: Optional[float] = None, lng: Optional[float] = None,
              author_id: Optional[str] = None, me: dict = Depends(current_user)):
    """The feed: unexpired posts by parents within `radius` miles, newest first.
    With author_id, that one parent's unexpired posts instead (for profiles)."""
    now = now_ts()
    radius_m = radius * MILES_TO_METERS
    origin, origin_params = origin_sql(me["location"], lat, lng)

    select = f"SELECT {POST_COLUMNS}"
    params: list = []
    if origin:
        select += f", ST_Distance(geography(u.location), geography({origin})) AS distance_m"
        params += origin_params

    where = [f"p.expires_at > %s", blocked_clause("u")]
    params += [now, me["id"], me["id"]]
    if author_id:
        require_uuid(author_id, "User")
        where.append("p.author_id = %s")
        params.append(author_id)
    elif origin:
        where.append(f"(u.location IS NULL OR ST_DWithin(geography(u.location), geography({origin}), %s))")
        params += [*origin_params, radius_m]

    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(f"{select}{POST_FROM} WHERE {' AND '.join(where)} ORDER BY p.created_at DESC", params)
            rows = cur.fetchall()
    return [row_to_post(r, me["id"]) for r in rows]


@app.post("/posts")
def create_post(req: PostRequest, me: dict = Depends(current_user)):
    now = now_ts()
    radius_m = req.radius * MILES_TO_METERS
    if req.age_range and (len(req.age_range) != 2 or req.age_range[0] > req.age_range[1]):
        raise HTTPException(status_code=400, detail="Age range must be [min, max].")
    pushes: List[dict] = []

    with get_db() as conn:
        with conn.cursor() as cur:
            post_id = make_id()
            cur.execute(
                """INSERT INTO posts
                   (id, author_id, content, priority, radius, tags, age_range,
                    comments, helpers, shares, completed, created_at, expires_at)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,'[]','[]',0,FALSE,%s,%s)""",
                (post_id, me["id"], req.content, req.priority, req.radius,
                 json.dumps(req.tags),
                 json.dumps(req.age_range) if req.age_range else None,
                 now, now + PRIORITY_EXPIRY_MS[req.priority]),
            )

            # Notify nearby parents (never ones the author blocked, or who blocked the author).
            if me["location"] is not None:
                cur.execute(
                    f"""SELECT u.id, u.kids FROM users u
                        WHERE u.id != %s AND u.location IS NOT NULL
                          AND ST_DWithin(geography(u.location), geography(%s::geometry), %s)
                          AND {blocked_clause('u')}""",
                    (me["id"], me["location"], radius_m, me["id"], me["id"]),
                )
                nearby = cur.fetchall()
            else:
                nearby = []

            urgent = req.priority == "Emergency Medical"
            for u in nearby:
                kids = _parse_json(u["kids"], [])
                if req.age_range and not any(req.age_range[0] <= k["age"] <= req.age_range[1] for k in kids):
                    continue
                pushes += add_notification(
                    cur, str(u["id"]), "new_post",
                    f"New {req.priority} request nearby: {req.content[:80]}",
                    post_id, related_user_id=me["id"], urgent=urgent,
                )
            row = _fetch_post(cur, post_id, me)

    dispatch_push(pushes)
    return row_to_post(row, me["id"])


def _load_visible_post(cur, post_id: str, me: dict) -> dict:
    """The raw post row, or 404 if it doesn't exist or its author and the viewer have blocked each other."""
    require_uuid(post_id, "Post")
    cur.execute("SELECT * FROM posts WHERE id = %s", (post_id,))
    post = cur.fetchone()
    if not post or is_blocked_between(cur, me["id"], str(post["author_id"])):
        raise HTTPException(status_code=404, detail="Post not found.")
    return post


@app.get("/posts/{post_id}")
def get_post(post_id: str, me: dict = Depends(current_user)):
    with get_db() as conn:
        with conn.cursor() as cur:
            _load_visible_post(cur, post_id, me)
            row = _fetch_post(cur, post_id, me)
    return row_to_post(row, me["id"])


@app.patch("/posts/{post_id}")
def edit_post(post_id: str, req: PostRequest, me: dict = Depends(current_user)):
    with get_db() as conn:
        with conn.cursor() as cur:
            post = _load_visible_post(cur, post_id, me)
            if str(post["author_id"]) != me["id"]:
                raise HTTPException(status_code=403, detail="Only the author can edit this post.")
            if post["completed"]:
                raise HTTPException(status_code=400, detail="Cannot edit a completed post.")
            cur.execute(
                "UPDATE posts SET content=%s, priority=%s, radius=%s, tags=%s, age_range=%s WHERE id=%s",
                (req.content, req.priority, req.radius, json.dumps(req.tags),
                 json.dumps(req.age_range) if req.age_range else None, post_id),
            )
            row = _fetch_post(cur, post_id, me)
    return row_to_post(row, me["id"])


@app.delete("/posts/{post_id}")
def delete_post(post_id: str, me: dict = Depends(current_user)):
    with get_db() as conn:
        with conn.cursor() as cur:
            post = _load_visible_post(cur, post_id, me)
            if str(post["author_id"]) != me["id"]:
                raise HTTPException(status_code=403, detail="Only the author can delete this post.")
            cur.execute("DELETE FROM notifications WHERE post_id = %s", (post_id,))
            cur.execute("DELETE FROM posts WHERE id = %s", (post_id,))
    return {"deleted": True}


@app.post("/posts/{post_id}/comments")
def add_comment(post_id: str, req: CommentRequest, me: dict = Depends(current_user)):
    pushes: List[dict] = []
    with get_db() as conn:
        with conn.cursor() as cur:
            post = _load_visible_post(cur, post_id, me)
            if post["completed"]:
                raise HTTPException(status_code=400, detail="Cannot comment on a completed post.")
            comment = {
                "id": make_id(),
                "author": row_to_user_public(me),
                "content": req.content,
                "created_at": now_ts(),
            }
            cur.execute(
                "UPDATE posts SET comments = comments || %s::jsonb WHERE id = %s",
                (json.dumps([comment]), post_id),
            )
            if str(post["author_id"]) != me["id"]:
                pushes += add_notification(
                    cur, str(post["author_id"]), "comment",
                    f"{me['display_name']} commented on your post.", post_id, related_user_id=me["id"],
                )
    dispatch_push(pushes)
    return comment


@app.post("/posts/{post_id}/help")
def offer_help(post_id: str, me: dict = Depends(current_user)):
    """'I can help': adds the viewer to the post's helpers and tells the author."""
    pushes: List[dict] = []
    with get_db() as conn:
        with conn.cursor() as cur:
            post = _load_visible_post(cur, post_id, me)
            if str(post["author_id"]) == me["id"]:
                raise HTTPException(status_code=400, detail="You can't offer help on your own post.")
            if post["completed"]:
                raise HTTPException(status_code=400, detail="This request is already resolved.")
            helpers = _parse_json(post["helpers"], [])
            if not any(h["id"] == me["id"] for h in helpers):
                helper = {**row_to_user_public(me), "offered_at": now_ts()}
                cur.execute(
                    "UPDATE posts SET helpers = helpers || %s::jsonb WHERE id = %s",
                    (json.dumps([helper]), post_id),
                )
                pushes += add_notification(
                    cur, str(post["author_id"]), "help_offer",
                    f"{me['display_name']} can help with your request! 🙌", post_id, related_user_id=me["id"],
                    urgent=post["priority"] == "Emergency Medical",
                )
            row = _fetch_post(cur, post_id, me)
    dispatch_push(pushes)
    return row_to_post(row, me["id"])


@app.delete("/posts/{post_id}/help")
def withdraw_help(post_id: str, me: dict = Depends(current_user)):
    """'Gotta bail': withdraws an earlier offer and tells the author so they can ask someone else."""
    pushes: List[dict] = []
    with get_db() as conn:
        with conn.cursor() as cur:
            post = _load_visible_post(cur, post_id, me)
            helpers = _parse_json(post["helpers"], [])
            if any(h["id"] == me["id"] for h in helpers):
                cur.execute(
                    "UPDATE posts SET helpers = %s WHERE id = %s",
                    (json.dumps([h for h in helpers if h["id"] != me["id"]]), post_id),
                )
                if not post["completed"]:
                    pushes += add_notification(
                        cur, str(post["author_id"]), "help_withdrawn",
                        f"{me['display_name']} can no longer help with your request.", post_id,
                        related_user_id=me["id"],
                    )
            row = _fetch_post(cur, post_id, me)
    dispatch_push(pushes)
    return row_to_post(row, me["id"])


@app.post("/posts/{post_id}/share")
def share_post(post_id: str, me: dict = Depends(current_user)):
    pushes: List[dict] = []
    with get_db() as conn:
        with conn.cursor() as cur:
            post = _load_visible_post(cur, post_id, me)
            cur.execute("UPDATE posts SET shares = shares + 1 WHERE id = %s RETURNING shares", (post_id,))
            new_shares = cur.fetchone()["shares"]
            if str(post["author_id"]) != me["id"]:
                pushes += add_notification(
                    cur, str(post["author_id"]), "share",
                    f"{me['display_name']} shared your post.", post_id, related_user_id=me["id"],
                )
    dispatch_push(pushes)
    return {"shares": new_shares}


@app.post("/posts/{post_id}/complete")
def complete_post(post_id: str, req: CompleteRequest, me: dict = Depends(current_user)):
    pushes: List[dict] = []
    with get_db() as conn:
        with conn.cursor() as cur:
            post = _load_visible_post(cur, post_id, me)
            if str(post["author_id"]) != me["id"]:
                raise HTTPException(status_code=403, detail="Only the post author can complete a post.")
            if post["completed"]:
                raise HTTPException(status_code=400, detail="Post already completed.")

            kudos_id = req.kudos_user_id
            if kudos_id:
                require_uuid(kudos_id, "Kudos user")
                if kudos_id == me["id"]:
                    raise HTTPException(status_code=400, detail="You can't give kudos to yourself.")
                cur.execute("SELECT 1 FROM users WHERE id = %s", (kudos_id,))
                if not cur.fetchone():
                    raise HTTPException(status_code=404, detail="Kudos user not found.")

            cur.execute(
                "UPDATE posts SET completed = TRUE, kudos_user_id = %s, kudos_stars = %s WHERE id = %s",
                (kudos_id, req.stars if kudos_id else None, post_id),
            )
            if kudos_id:
                cur.execute("UPDATE users SET kudos_count = kudos_count + 1 WHERE id = %s", (kudos_id,))
                # Trust score = average of every star rating this parent has received.
                cur.execute(
                    """SELECT ROUND(AVG(kudos_stars)::numeric, 1) AS avg FROM posts
                       WHERE kudos_user_id = %s AND kudos_stars IS NOT NULL""",
                    (kudos_id,),
                )
                avg = cur.fetchone()["avg"]
                if avg is not None:
                    cur.execute("UPDATE users SET trust_score = %s WHERE id = %s", (float(avg), kudos_id))
                pushes += add_notification(
                    cur, kudos_id, "kudos",
                    f"{me['display_name']} gave you Kudos! 🏆", post_id, related_user_id=me["id"],
                )
            row = _fetch_post(cur, post_id, me)
    dispatch_push(pushes)
    return row_to_post(row, me["id"])

# ─────────────────────────────────────────────
# MESSAGE ROUTES
# ─────────────────────────────────────────────

def _message_out(r: dict) -> dict:
    return {"id": str(r["id"]), "from_id": str(r["from_id"]), "to_id": str(r["to_id"]),
            "content": r["content"], "created_at": r["created_at"], "read_at": r.get("read_at")}


@app.post("/messages")
def send_message(req: MessageRequest, me: dict = Depends(current_user)):
    require_uuid(req.to_id, "User")
    if req.to_id == me["id"]:
        raise HTTPException(status_code=400, detail="You can't message yourself.")
    pushes: List[dict] = []
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM users WHERE id = %s", (req.to_id,))
            if not cur.fetchone() or is_blocked_between(cur, me["id"], req.to_id):
                raise HTTPException(status_code=404, detail="User not found.")
            msg = {"id": make_id(), "from_id": me["id"], "to_id": req.to_id,
                   "content": req.content, "created_at": now_ts(), "read_at": None}
            cur.execute(
                "INSERT INTO messages (id, from_id, to_id, content, created_at) VALUES (%s,%s,%s,%s,%s)",
                (msg["id"], me["id"], req.to_id, req.content, msg["created_at"]),
            )
            pushes += add_notification(
                cur, req.to_id, "message", f"{me['display_name']}: {req.content[:80]}",
                related_user_id=me["id"],
            )
    dispatch_push(pushes)
    return msg


@app.get("/conversations")
def list_conversations(me: dict = Depends(current_user)):
    """The inbox: one row per person I've messaged with, newest first, with unread counts."""
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                f"""SELECT t.*, u.* FROM (
                        SELECT DISTINCT ON (other_id) other_id, content AS last_content,
                               created_at AS last_at, from_id AS last_from_id
                        FROM (SELECT CASE WHEN from_id = %s THEN to_id ELSE from_id END AS other_id,
                                     content, created_at, from_id
                              FROM messages WHERE from_id = %s OR to_id = %s) m
                        ORDER BY other_id, created_at DESC
                    ) t JOIN users u ON u.id = t.other_id
                    WHERE {blocked_clause('u')}
                    ORDER BY t.last_at DESC""",
                (me["id"], me["id"], me["id"], me["id"], me["id"]),
            )
            rows = cur.fetchall()
            cur.execute(
                "SELECT from_id, COUNT(*) AS c FROM messages WHERE to_id = %s AND read_at IS NULL GROUP BY from_id",
                (me["id"],),
            )
            unread = {str(r["from_id"]): r["c"] for r in cur.fetchall()}
    return [
        {
            "user": row_to_user_public(r),
            "last_message": {"content": r["last_content"], "created_at": r["last_at"],
                             "from_me": str(r["last_from_id"]) == me["id"]},
            "unread": unread.get(str(r["id"]), 0),
        }
        for r in rows
    ]


@app.get("/messages/{other_id}")
def get_messages(other_id: str, me: dict = Depends(current_user)):
    """My conversation with one other parent. Opening it marks their messages to me read."""
    require_uuid(other_id, "User")
    with get_db() as conn:
        with conn.cursor() as cur:
            if is_blocked_between(cur, me["id"], other_id):
                raise HTTPException(status_code=404, detail="User not found.")
            cur.execute(
                """SELECT * FROM messages
                   WHERE (from_id = %s AND to_id = %s) OR (from_id = %s AND to_id = %s)
                   ORDER BY created_at""",
                (me["id"], other_id, other_id, me["id"]),
            )
            rows = cur.fetchall()
            cur.execute(
                "UPDATE messages SET read_at = %s WHERE from_id = %s AND to_id = %s AND read_at IS NULL",
                (now_ts(), other_id, me["id"]),
            )
            cur.execute(
                """UPDATE notifications SET read = TRUE
                   WHERE user_id = %s AND type = 'message' AND related_user_id = %s AND read = FALSE""",
                (me["id"], other_id),
            )
    return [_message_out(r) for r in rows]

# ─────────────────────────────────────────────
# NOTIFICATION ROUTES
# ─────────────────────────────────────────────

def _notification_out(r: dict) -> dict:
    return {"id": str(r["id"]), "user_id": str(r["user_id"]), "type": r["type"],
            "content": r["content"], "post_id": str(r["post_id"]) if r["post_id"] else None,
            "related_user_id": str(r["related_user_id"]) if r["related_user_id"] else None,
            "created_at": r["created_at"], "read": r["read"]}


@app.get("/notifications")
def get_notifications(me: dict = Depends(current_user)):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT * FROM notifications WHERE user_id = %s ORDER BY created_at DESC LIMIT 200",
                (me["id"],),
            )
            rows = cur.fetchall()
    return [_notification_out(r) for r in rows]


@app.patch("/notifications/{notif_id}/read")
def mark_read(notif_id: str, me: dict = Depends(current_user)):
    require_uuid(notif_id, "Notification")
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE notifications SET read = TRUE WHERE id = %s AND user_id = %s RETURNING *",
                (notif_id, me["id"]),
            )
            row = cur.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Notification not found.")
    return {"id": str(row["id"]), "read": row["read"]}


@app.post("/notifications/read-all")
def mark_all_read(me: dict = Depends(current_user)):
    with get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("UPDATE notifications SET read = TRUE WHERE user_id = %s AND read = FALSE", (me["id"],))
    return {"read": True}

# ─────────────────────────────────────────────
# STATS + HEALTH CHECK
# ─────────────────────────────────────────────

@app.get("/stats")
def get_stats(radius: int = 50, lat: Optional[float] = None, lng: Optional[float] = None,
              me: dict = Depends(current_user)):
    radius_m = radius * MILES_TO_METERS
    now = now_ts()
    sixty_days_ago = now - 60 * 24 * 60 * 60 * 1000
    origin, origin_params = origin_sql(me["location"], lat, lng)

    with get_db() as conn:
        with conn.cursor() as cur:
            if origin:
                cur.execute(
                    f"""SELECT COUNT(*) AS c FROM users u
                        WHERE u.id != %s AND u.last_active_at > %s AND u.location IS NOT NULL
                          AND ST_DWithin(geography(u.location), geography({origin}), %s)""",
                    [me["id"], sixty_days_ago, *origin_params, radius_m],
                )
            else:
                cur.execute(
                    "SELECT COUNT(*) AS c FROM users WHERE id != %s AND last_active_at > %s",
                    (me["id"], sixty_days_ago),
                )
            active_nearby = cur.fetchone()["c"]

            # Same rules as the feed, so this matches what the feed actually shows.
            where = f"p.expires_at > %s AND p.completed = FALSE AND {blocked_clause('u')}"
            params = [now, me["id"], me["id"]]
            if origin:
                where += f" AND (u.location IS NULL OR ST_DWithin(geography(u.location), geography({origin}), %s))"
                params += [*origin_params, radius_m]
            cur.execute(f"SELECT COUNT(*) AS c FROM posts p JOIN users u ON p.author_id = u.id WHERE {where}", params)
            open_posts = cur.fetchone()["c"]

    return {"parents_nearby": active_nearby, "open_posts": open_posts}


@app.get("/")
def root():
    return {"status": "ParentsHub API running"}
