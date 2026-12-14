# SkillSwap API regression tests (public URL). Mostly read-only / rejected-mutation checks against live demo data.
import os
from datetime import datetime, timezone, timedelta

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("REACT_APP_BACKEND_URL="):
                BASE_URL = line.split("=", 1)[1].strip().rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def s():
    return requests.Session()


@pytest.fixture(scope="module")
def offers(s):
    r = s.get(f"{API}/offers")
    assert r.status_code == 200
    return r.json()


def _by_title(offers, title):
    return next(o for o in offers if o["title"] == title)


def _future(hours):
    return (datetime.now(timezone.utc) + timedelta(hours=hours)).isoformat()


# --- meta / health
def test_root_and_meta(s):
    assert s.get(f"{API}/").json()["roll_number"] == "2601040034"
    m = s.get(f"{API}/meta").json()
    assert m["starting_credits"] == 10 and m["max_active"] == 3 and m["window_days"] == 7


def test_members_listed(s):
    ids = {m["id"] for m in s.get(f"{API}/members").json()}
    assert {"MB-AARAV", "MB-PRIYA", "MB-DANIEL", "MB-MEI", "MB-SOFIA"} <= ids
    assert s.get(f"{API}/members/MB-NOPE").status_code == 404


# --- marketplace
def test_marketplace_min_offers_and_no_objectid(offers):
    assert len(offers) >= 12
    assert all("_id" not in o for o in offers)


def test_search_title_and_mentor(s):
    t = s.get(f"{API}/offers", params={"q": "sql"}).json()
    assert [o["title"] for o in t] == ["SQL for Data Analysis"]
    m = s.get(f"{API}/offers", params={"q": "mei lin"}).json()
    assert len(m) >= 3 and all(o["mentor_name"] == "Mei Lin" for o in m)


def test_filters(s):
    r = s.get(f"{API}/offers", params={"category": "Music", "level": "Beginner"}).json()
    assert r and all(o["category"] == "Music" and o["level"] == "Beginner" for o in r)


@pytest.mark.parametrize("sort,key,rev", [("cost_asc", "cost", False), ("cost_desc", "cost", True), ("rating_desc", "rating_avg", True)])
def test_sorts(s, sort, key, rev):
    vals = [o[key] for o in s.get(f"{API}/offers", params={"sort": sort}).json()]
    assert vals == sorted(vals, reverse=rev)


def test_fully_booked_guitar(offers):
    g = _by_title(offers, "Acoustic Guitar Basics")
    assert g["fully_booked"] is True and g["open_slots"] == 0


# --- booking rules (all rejected => no data change)
def test_self_booking_blocked(s, offers):
    o = _by_title(offers, "SQL for Data Analysis")
    slot = next(x for x in o["slots"] if x["state"] == "open")
    r = s.post(f"{API}/bookings", json={"learner_id": "MB-MEI", "offer_id": o["id"], "slot_id": slot["id"]})
    assert r.status_code == 400 and r.json()["code"] == "SELF_BOOKING"


def test_occupied_slot_409(s, offers):
    g = _by_title(offers, "Acoustic Guitar Basics")
    r = s.post(f"{API}/bookings", json={"learner_id": "MB-SOFIA" if False else "MB-PRIYA", "offer_id": g["id"], "slot_id": g["slots"][0]["id"]})
    assert r.status_code == 409 and r.json()["code"] == "SLOT_OCCUPIED"


def test_insufficient_credits(s, offers):
    # Aarav seeded with 3 credits; React Hooks costs 4
    bal = s.get(f"{API}/members/MB-AARAV").json()["balance"]
    o = _by_title(offers, "React Hooks Deep Dive")
    if bal >= o["cost"]:
        pytest.skip("Aarav has enough credits now")
    slot = next(x for x in o["slots"] if x["state"] == "open")
    r = s.post(f"{API}/bookings", json={"learner_id": "MB-AARAV", "offer_id": o["id"], "slot_id": slot["id"]})
    assert r.status_code == 400 and r.json()["code"] in ("INSUFFICIENT_CREDITS", "MAX_ACTIVE", "OVERLAP")


def test_unknown_offer_and_slot_404(s, offers):
    assert s.post(f"{API}/bookings", json={"learner_id": "MB-PRIYA", "offer_id": "OF-NOPE", "slot_id": "x"}).status_code == 404
    o = offers[0]
    assert s.post(f"{API}/bookings", json={"learner_id": "MB-DANIEL", "offer_id": o["id"], "slot_id": "SL-NOPE"}).status_code == 404


# --- session lifecycle rules
def _find(s, member, pred, mentor=False):
    path = "mentor-bookings" if mentor else "bookings"
    return next((b for b in s.get(f"{API}/members/{member}/{path}").json() if pred(b)), None)


def test_completed_cannot_be_cancelled(s):
    b = _find(s, "MB-AARAV", lambda b: b["status"] == "COMPLETED")
    if not b:
        pytest.skip("no completed booking")
    r = s.post(f"{API}/bookings/{b['id']}/cancel", json={"member_id": "MB-AARAV"})
    assert r.status_code == 400 and r.json()["code"] == "ALREADY_COMPLETED"


def test_cancelled_cannot_be_completed(s):
    b = _find(s, "MB-SOFIA", lambda b: b["status"] == "CANCELLED", mentor=True)
    if not b:
        pytest.skip("no cancelled booking")
    r = s.post(f"{API}/bookings/{b['id']}/complete", json={"member_id": "MB-SOFIA"})
    assert r.status_code == 400 and r.json()["code"] == "CANCELLED"


def test_complete_too_early(s):
    b = _find(s, "MB-SOFIA", lambda b: b["status"] == "BOOKED" and not b["has_started"], mentor=True)
    if not b:
        pytest.skip("no future booking")
    r = s.post(f"{API}/bookings/{b['id']}/complete", json={"member_id": "MB-SOFIA"})
    assert r.status_code == 400 and r.json()["code"] == "TOO_EARLY"


def test_only_mentor_can_complete_and_only_learner_cancel(s):
    b = _find(s, "MB-SOFIA", lambda b: b["status"] == "BOOKED", mentor=True)
    if not b:
        pytest.skip("no booking")
    assert s.post(f"{API}/bookings/{b['id']}/complete", json={"member_id": "MB-PRIYA"}).status_code == 403
    assert s.post(f"{API}/bookings/{b['id']}/cancel", json={"member_id": "MB-PRIYA"}).status_code == 403


def test_mentor_bookings_sorted(s):
    for m in ("MB-SOFIA", "MB-DANIEL", "MB-PRIYA"):
        starts = [b["start"] for b in s.get(f"{API}/members/{m}/mentor-bookings").json()]
        assert starts == sorted(starts)


def test_duplicate_rating_409(s):
    b = _find(s, "MB-AARAV", lambda b: b["status"] == "COMPLETED" and b["rating"] is not None)
    if not b:
        pytest.skip("no rated booking")
    r = s.post(f"{API}/bookings/{b['id']}/rate", json={"member_id": "MB-AARAV", "stars": 5})
    assert r.status_code == 409 and r.json()["code"] == "DUPLICATE_RATING"


# --- offer validation (all rejected)
@pytest.mark.parametrize("slots,code", [([], "NO_SLOTS"), (["2020-01-01T10:00:00Z"], "PAST_SLOT"), ([_future(24 * 9)], "OUT_OF_WINDOW"), ([_future(30), _future(30.5)], "SLOT_OVERLAP")])
def test_offer_slot_validation(s, slots, code):
    body = {"mentor_id": "MB-SOFIA", "title": "TEST_Invalid", "description": "TEST offer should be rejected", "category": "Music",
            "level": "Beginner", "cost": 2, "duration": 60, "slots": slots}
    r = s.post(f"{API}/offers", json=body)
    assert r.status_code == 400 and r.json()["code"] == code


def test_offer_field_validation(s):
    base = {"mentor_id": "MB-SOFIA", "title": "TEST_Invalid", "description": "TEST offer should be rejected", "category": "Music",
            "level": "Beginner", "cost": 2, "duration": 60, "slots": [_future(30)]}
    for k, v in [("cost", 0), ("cost", 11), ("duration", 50), ("category", "Cooking"), ("title", "ab")]:
        r = s.post(f"{API}/offers", json={**base, k: v})
        assert r.status_code == 400, (k, v, r.text)


# --- exam progress / sandbox self-test
def test_exam_selftest_all_pass(s):
    r = s.post(f"{API}/exam/self-test", timeout=60)
    assert r.status_code == 200
    res = r.json()["selftest"]["results"]
    assert len(res) >= 14 and all(x["status"] == "passed" for x in res), [x for x in res if x["status"] != "passed"]
    p = s.get(f"{API}/exam/progress").json()
    assert p["summary"] and p["sections"]
