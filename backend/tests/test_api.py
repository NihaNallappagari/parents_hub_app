"""API tests. They need a PostgreSQL server with PostGIS and use (and wipe) the
database in TEST_DATABASE_URL, default postgresql://$USER@localhost/parentshub_test.

    createdb parentshub_test
    pytest
"""
import os
import sys

os.environ["DATABASE_URL"] = os.getenv(
    "TEST_DATABASE_URL", f"postgresql://{os.getenv('USER', 'postgres')}@localhost/parentshub_test"
)
os.environ["PUSH_ENABLED"] = "0"
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import pytest
from fastapi.testclient import TestClient

import main

_real_send_otp_email = main.send_otp_email  # kept before the fixture swaps it out

# Two homes ~1.5 miles apart in Austin, and one ~150 miles away in Houston.
HOMES = {
    "near_a": (30.2672, -97.7431),
    "near_b": (30.2850, -97.7335),
    "far": (29.7604, -95.3698),
}


@pytest.fixture(autouse=True)
def fake_services(monkeypatch):
    sent = {}
    pushes = []
    monkeypatch.setattr(main, "send_otp_email", lambda email, name, code: sent.__setitem__(email, code) or True)
    monkeypatch.setattr(main, "dispatch_push", lambda msgs: pushes.extend(msgs))
    monkeypatch.setattr(main, "validate_email", lambda e, check_deliverability=True: type("E", (), {"normalized": e.lower()})())
    main._test_sent, main._test_pushes = sent, pushes
    yield


@pytest.fixture(scope="module")
def client():
    with TestClient(main.app) as c:
        with main.get_db() as conn:
            with conn.cursor() as cur:
                cur.execute("TRUNCATE reports, blocks, push_tokens, sessions, notifications, messages, posts, users CASCADE")
        yield c


_counter = [0]


def signup(client, monkeypatch, home="near_a", kids=(4,), name=None):
    _counter[0] += 1
    name = name or f"parent{_counter[0]}"
    email = f"{name}@example.com"
    monkeypatch.setattr(main, "geocode_address", lambda *a: HOMES[home])
    r = client.post("/auth/register", json={
        "name": name, "email": email, "display_name": name, "password": "correct horse",
        "location": {"address": "1 Main St", "city": "Austin", "state": "TX", "zip": "78701"},
        "kids": [{"age": k} for k in kids],
    })
    assert r.status_code == 200, r.text
    r = client.post("/auth/verify-otp", json={"email": email, "code": main._test_sent[email]})
    assert r.status_code == 200, r.text
    body = r.json()
    return {"id": body["user"]["id"], "email": email, "h": {"Authorization": f"Bearer {body['token']}"}}


def test_password_is_hashed_and_login_works(client, monkeypatch):
    p = signup(client, monkeypatch)
    with main.get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT password FROM users WHERE id = %s", (p["id"],))
            assert cur.fetchone()["password"].startswith("scrypt$")
    assert client.post("/auth/login", json={"email": p["email"], "password": "wrong pass"}).status_code == 401
    r = client.post("/auth/login", json={"email": p["email"], "password": "correct horse"})
    assert r.status_code == 200 and r.json()["token"] != p["id"]


def test_legacy_plaintext_password_is_upgraded(client, monkeypatch):
    p = signup(client, monkeypatch)
    with main.get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("UPDATE users SET password = 'old plain' WHERE id = %s", (p["id"],))
    assert client.post("/auth/login", json={"email": p["email"], "password": "old plain"}).status_code == 200
    with main.get_db() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT password FROM users WHERE id = %s", (p["id"],))
            assert cur.fetchone()["password"].startswith("scrypt$")


def test_requests_need_a_real_session(client, monkeypatch):
    p = signup(client, monkeypatch)
    assert client.get("/posts").status_code == 401
    # The old "token" was the user's id; it must no longer work.
    assert client.get("/posts", headers={"Authorization": f"Bearer {p['id']}"}).status_code == 401
    assert client.get("/me", headers=p["h"]).json()["id"] == p["id"]
    client.post("/auth/logout", headers=p["h"])
    assert client.get("/me", headers=p["h"]).status_code == 401


def test_otp_attempts_are_limited(client, monkeypatch):
    monkeypatch.setattr(main, "geocode_address", lambda *a: HOMES["near_a"])
    client.post("/auth/register", json={
        "name": "brute", "email": "brute@example.com", "display_name": "brute", "password": "correct horse",
        "location": {"city": "Austin", "state": "TX", "zip": "78701"}, "kids": [],
    })
    for _ in range(main.OTP_MAX_ATTEMPTS):
        assert client.post("/auth/verify-otp", json={"email": "brute@example.com", "code": "000000"}).status_code in (400,)
    real = main._test_sent["brute@example.com"]
    assert client.post("/auth/verify-otp", json={"email": "brute@example.com", "code": real}).status_code == 429


def test_feed_radius_distance_and_age_targeted_notifications(client, monkeypatch):
    author = signup(client, monkeypatch, "near_a", kids=(3,))
    toddler_parent = signup(client, monkeypatch, "near_b", kids=(2,))
    teen_parent = signup(client, monkeypatch, "near_b", kids=(15,))
    far_parent = signup(client, monkeypatch, "far", kids=(2,))

    r = client.post("/posts", headers=author["h"], json={
        "content": "Need infant Tylenol tonight", "priority": "Emergency Medical", "radius": 10, "age_range": [0, 5],
    })
    assert r.status_code == 200, r.text
    post = r.json()

    notified = lambda p: any(n["post_id"] == post["id"] for n in client.get("/notifications", headers=p["h"]).json())
    assert notified(toddler_parent)
    assert not notified(teen_parent)   # outside the age range
    assert not notified(far_parent)    # outside the radius

    feed = client.get("/posts", headers=toddler_parent["h"], params={"radius": 10}).json()
    mine = next(p for p in feed if p["id"] == post["id"])
    assert 1.0 <= mine["distance_miles"] <= 2.0 and mine["distance_miles"] * 2 == int(mine["distance_miles"] * 2)
    assert post["id"] not in [p["id"] for p in client.get("/posts", headers=far_parent["h"], params={"radius": 10}).json()]


def test_only_author_can_edit_or_delete(client, monkeypatch):
    a = signup(client, monkeypatch)
    b = signup(client, monkeypatch, "near_b")
    post = client.post("/posts", headers=a["h"], json={"content": "Borrow a car seat?", "priority": "General", "radius": 5}).json()
    body = {"content": "hacked", "priority": "General", "radius": 5}
    assert client.patch(f"/posts/{post['id']}", headers=b["h"], json=body).status_code == 403
    assert client.delete(f"/posts/{post['id']}", headers=b["h"]).status_code == 403
    assert client.delete(f"/posts/{post['id']}", headers=a["h"]).status_code == 200


def test_i_can_help_and_kudos(client, monkeypatch):
    a = signup(client, monkeypatch)
    b = signup(client, monkeypatch, "near_b")
    post = client.post("/posts", headers=a["h"], json={"content": "School pickup at 3?", "priority": "Important", "radius": 5}).json()

    assert client.post(f"/posts/{post['id']}/help", headers=a["h"]).status_code == 400
    r = client.post(f"/posts/{post['id']}/help", headers=b["h"]).json()
    assert r["i_can_help"] and [h["id"] for h in r["helpers"]] == [b["id"]]
    assert any(n["type"] == "help_offer" for n in client.get("/notifications", headers=a["h"]).json())

    r = client.delete(f"/posts/{post['id']}/help", headers=b["h"]).json()
    assert r["helpers"] == []
    client.post(f"/posts/{post['id']}/help", headers=b["h"])

    assert client.post(f"/posts/{post['id']}/complete", headers=b["h"], json={"kudos_user_id": b["id"]}).status_code == 403
    r = client.post(f"/posts/{post['id']}/complete", headers=a["h"], json={"kudos_user_id": b["id"], "stars": 4})
    assert r.status_code == 200 and r.json()["kudos"]["id"] == b["id"]
    me_b = client.get(f"/users/{b['id']}", headers=a["h"]).json()
    assert me_b["kudos_count"] == 1 and me_b["trust_score"] == 4.0


def test_messages_are_private_and_inbox_works(client, monkeypatch):
    a = signup(client, monkeypatch)
    b = signup(client, monkeypatch, "near_b")
    c = signup(client, monkeypatch, "near_b")
    assert client.post("/messages", headers=a["h"], json={"to_id": b["id"], "content": "Hi! I have the stroller"}).status_code == 200

    # c can only ever see its own conversations.
    assert client.get(f"/messages/{a['id']}", headers=c["h"]).json() == []
    assert client.get("/conversations", headers=c["h"]).json() == []

    inbox = client.get("/conversations", headers=b["h"]).json()
    assert inbox[0]["user"]["id"] == a["id"] and inbox[0]["unread"] == 1
    thread = client.get(f"/messages/{a['id']}", headers=b["h"]).json()
    assert [m["content"] for m in thread] == ["Hi! I have the stroller"]
    assert client.get("/conversations", headers=b["h"]).json()[0]["unread"] == 0

    notif = client.get("/notifications", headers=b["h"]).json()[0]
    assert client.patch(f"/notifications/{notif['id']}/read", headers=c["h"]).status_code == 404


def test_blocking_hides_posts_and_stops_messages(client, monkeypatch):
    a = signup(client, monkeypatch)
    b = signup(client, monkeypatch, "near_b")
    post = client.post("/posts", headers=a["h"], json={"content": "Spare diapers?", "priority": "General", "radius": 10}).json()

    assert client.post(f"/users/{a['id']}/block", headers=b["h"]).status_code == 200
    assert post["id"] not in [p["id"] for p in client.get("/posts", headers=b["h"]).json()]
    assert client.get(f"/posts/{post['id']}", headers=b["h"]).status_code == 404
    assert client.post("/messages", headers=a["h"], json={"to_id": b["id"], "content": "hello"}).status_code == 404
    assert client.get(f"/users/{b['id']}", headers=a["h"]).status_code == 404
    assert [u["id"] for u in client.get("/me/blocks", headers=b["h"]).json()] == [a["id"]]

    client.delete(f"/users/{a['id']}/block", headers=b["h"])
    assert post["id"] in [p["id"] for p in client.get("/posts", headers=b["h"]).json()]


def test_report(client, monkeypatch):
    a = signup(client, monkeypatch)
    r = client.post("/reports", headers=a["h"], json={"target_type": "post", "target_id": "x", "reason": "spam"})
    assert r.status_code == 200
    assert client.post("/reports", headers=a["h"], json={"target_type": "post", "target_id": "x", "reason": "nope"}).status_code == 422


def test_push_tokens_receive_notifications(client, monkeypatch):
    a = signup(client, monkeypatch)
    b = signup(client, monkeypatch, "near_b")
    client.post("/me/push-token", headers=b["h"], json={"token": "ExponentPushToken[abc]", "platform": "ios"})
    main._test_pushes.clear()
    client.post("/posts", headers=a["h"], json={"content": "Fever, need a thermometer", "priority": "Emergency Medical", "radius": 10})
    push = next(m for m in main._test_pushes if m["to"] == "ExponentPushToken[abc]")
    assert push["priority"] == "high" and push["channelId"] == "emergency" and push["data"]["type"] == "new_post"


def test_delete_account_removes_everything(client, monkeypatch):
    a = signup(client, monkeypatch)
    b = signup(client, monkeypatch, "near_b")
    b_post = client.post("/posts", headers=b["h"], json={"content": "Need a sitter", "priority": "General", "radius": 10}).json()
    client.post(f"/posts/{b_post['id']}/comments", headers=a["h"], json={"content": "I know one!"})
    client.post(f"/posts/{b_post['id']}/help", headers=a["h"])
    client.post("/posts", headers=a["h"], json={"content": "My post", "priority": "General", "radius": 10})
    client.post("/messages", headers=a["h"], json={"to_id": b["id"], "content": "hey"})

    assert client.request("DELETE", "/me", headers=a["h"], json={"password": "wrong pass"}).status_code == 401
    assert client.request("DELETE", "/me", headers=a["h"], json={"password": "correct horse"}).status_code == 200

    assert client.get("/me", headers=a["h"]).status_code == 401
    post = client.get(f"/posts/{b_post['id']}", headers=b["h"]).json()
    assert post["comments"] == [] and post["helpers"] == []
    assert client.get("/conversations", headers=b["h"]).json() == []
    assert client.post("/auth/login", json={"email": a["email"], "password": "correct horse"}).status_code == 401


def test_verification_email_goes_through_brevo_when_configured(monkeypatch):
    calls = []

    class Ok:
        status_code = 201
        text = ""

    monkeypatch.setattr(main, "BREVO_API_KEY", "test-key")
    monkeypatch.setattr(main, "EMAIL_FROM", "sender@example.com")
    monkeypatch.setattr(main.httpx, "post", lambda url, **kw: calls.append((url, kw)) or Ok())
    assert _real_send_otp_email("parent@example.com", "Pat", "123456") is True
    url, kw = calls[0]
    assert url == "https://api.brevo.com/v3/smtp/email"
    assert kw["headers"]["api-key"] == "test-key"
    assert kw["json"]["to"] == [{"email": "parent@example.com", "name": "Pat"}]
    assert "123456" in kw["json"]["textContent"]

    class Refused(Ok):
        status_code = 401
    monkeypatch.setattr(main.httpx, "post", lambda url, **kw: Refused())
    assert _real_send_otp_email("parent@example.com", "Pat", "123456") is False


def test_new_streets_fall_back_to_the_street_then_the_zip(monkeypatch):
    calls = []
    monkeypatch.setattr(main, "geocode_census", lambda *a: calls.append(("census", a[0])) or None)
    monkeypatch.setattr(main, "geocode_nominatim", lambda *a: calls.append(("osm", a[0])) or None)
    monkeypatch.setattr(main, "geocode_zip", lambda state, z: (36.19, -94.13) if (state, z) == ("AR", "72764") else None)

    # Neither the house nor the street is mapped yet: the ZIP's center is used.
    assert main.geocode_address("500 Newbuild Way", "Springdale", "AR", "72764") == (36.19, -94.13)
    assert calls == [("census", "500 Newbuild Way"), ("osm", "500 Newbuild Way"), ("osm", "Newbuild Way")]

    # The street is mapped even though the house isn't.
    monkeypatch.setattr(main, "geocode_nominatim", lambda *a: (36.18, -94.12) if a[0] == "Newbuild Way" else None)
    assert main.geocode_address("500 Newbuild Way", "Springdale", "AR", "72764") == (36.18, -94.12)

    # A ZIP that can't be found (or doesn't match the state) is still rejected.
    monkeypatch.setattr(main, "geocode_nominatim", lambda *a: None)
    assert main.geocode_address("500 Newbuild Way", "Springdale", "TX", "72764") is None
