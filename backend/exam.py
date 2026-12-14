"""Exam Progress: live read-only audit of the real data plus a sandboxed rule self-test."""
from collections import Counter, defaultdict
from datetime import timedelta

from motor.motor_asyncio import AsyncIOMotorClient

from services import (
    RuleError, book_session, cancel_booking, complete_booking, create_member, create_offer,
    filter_offers, mentor_bookings, iso, parse_dt, post_entry, present_offer, rate_booking, utcnow,
)

SANDBOX_COLLECTIONS = ("members", "offers", "bookings", "ledger")


def _r(passed, detail, pending=False):
    return {"status": "pending" if pending else ("passed" if passed else "failed"), "detail": detail}


async def audit(db):
    now = utcnow()
    members = await db.members.find({}, {"_id": 0}).to_list(1000)
    offers_raw = await db.offers.find({}, {"_id": 0}).to_list(1000)
    bookings = await db.bookings.find({}, {"_id": 0}).to_list(5000)
    ledger = await db.ledger.find({}, {"_id": 0}).to_list(20000)
    offers = [present_offer(o, now) for o in offers_raw]
    booking_ids = {b["id"] for b in bookings}
    a = {}

    a["offers12"] = _r(len(offers) >= 12, f"{len(offers)} skill offers in the marketplace")
    if offers:
        probe = offers[0]
        t = probe["title"].split()[0].lower()
        m = probe["mentor_name"].split()[0].lower()
        ok = all(t in o["title"].lower() or t in o["mentor_name"].lower() for o in filter_offers(offers, q=t)) \
            and probe in filter_offers(offers, q=m)
        a["search"] = _r(ok, f"Searched '{t}' (title) and '{m}' (mentor)")
        ok = all(o["category"] == probe["category"] and o["level"] == probe["level"]
                 for o in filter_offers(offers, category=probe["category"], level=probe["level"]))
        a["filters"] = _r(ok, f"Filtered {probe['category']} / {probe['level']}")
        costs = [o["cost"] for o in filter_offers(offers, sort="cost_asc")]
        ratings = [o["rating_avg"] for o in filter_offers(offers, sort="rating_desc")]
        a["sort"] = _r(costs == sorted(costs) and ratings == sorted(ratings, reverse=True), "Cost ↑ and rating ↓ order verified")
    full = [o for o in offers if o["fully_booked"]]
    a["fully_booked"] = _r(all(o["open_slots"] == 0 for o in full), f"{len(full)} offer(s) shown as Fully Booked", pending=not full)
    a["self_booking"] = _r(all(b["learner_id"] != b["mentor_id"] for b in bookings), "No stored booking is a self-booking")

    a["start10"] = _r(all(m["starting_credits"] == 10 for m in members), f"{len(members)} members, each started with 10 credits")
    sums = defaultdict(int)
    for e in ledger:
        sums[e["member_id"]] += e["amount"]
    bad = [m["name"] for m in members if m["balance"] != m["starting_credits"] + sums[m["id"]]]
    a["balance"] = _r(not bad, "Balance = 10 + ledger total for every member" if not bad else f"Mismatch: {', '.join(bad)}")
    types = {e["type"] for e in ledger}
    a["ledger_types"] = _r(types >= {"BOOKING", "REFUND", "EARNING"}, f"Ledger types present: {', '.join(sorted(types)) or 'none'}",
                           pending=not types >= {"BOOKING", "REFUND", "EARNING"})
    a["ledger_links"] = _r(all(e.get("created_at") and e["booking_id"] in booking_ids for e in ledger),
                           f"{len(ledger)} transactions carry a date and a linked session")
    keys = Counter((e["booking_id"], e["type"], e["member_id"]) for e in ledger)
    a["no_dupes"] = _r(all(c == 1 for c in keys.values()), "No duplicate transactions")

    a["unique_ids"] = _r(len(booking_ids) == len(bookings), f"{len(bookings)} bookings, all IDs unique")
    slot_owner = {s["id"]: s.get("booking_id") for o in offers_raw for s in o["slots"]}
    live = [b for b in bookings if b["status"] != "CANCELLED"]
    a["one_per_slot"] = _r(all(slot_owner.get(b["slot_id"]) == b["id"] for b in live)
                           and len({b["slot_id"] for b in live}) == len(live), "Each slot holds at most one learner")
    active = defaultdict(list)
    for b in bookings:
        if b["status"] == "BOOKED":
            active[b["learner_id"]].append(b)
    a["max3"] = _r(all(len(v) <= 3 for v in active.values()), "No learner holds more than 3 active bookings")
    overlap = any(parse_dt(x["start"]) < parse_dt(y["end"]) and parse_dt(y["start"]) < parse_dt(x["end"])
                  for v in active.values() for i, x in enumerate(v) for y in v[i + 1:])
    a["no_overlap"] = _r(not overlap, "No learner has overlapping active bookings")
    a["window"] = _r(all(parse_dt(b["start"]) - parse_dt(b["created_at"]) <= timedelta(days=7)
                         and parse_dt(b["start"]) > parse_dt(b["created_at"]) for b in bookings),
                     "Every booking was made for a future slot within 7 days")

    a["session_info"] = _r(all(b["id"] and b["start"] and b["mentor_name"] for b in bookings), "Bookings carry ID, time and mentor")
    statuses = {b["status"] for b in bookings}
    a["statuses"] = _r(statuses <= {"BOOKED", "COMPLETED", "CANCELLED"}, f"Statuses in use: {', '.join(sorted(statuses)) or 'none'}")
    cancelled = [b for b in bookings if b["status"] == "CANCELLED"]
    refund_ok = all(b["refund"] in (b["cost"], b["cost"] // 2) for b in cancelled)
    a["refunds"] = _r(refund_ok, f"{len(cancelled)} cancellation(s) refunded correctly", pending=not cancelled)
    a["released"] = _r(all(slot_owner.get(b["slot_id"]) != b["id"] for b in cancelled),
                       "Cancelled slots are released", pending=not cancelled)
    a["ratings"] = _r(all(o["rating_avg"] == (round(o["rating_sum"] / o["rating_count"], 2) if o["rating_count"] else 0) for o in offers_raw)
                      and all(b["rating"] is None or b["status"] == "COMPLETED" for b in bookings),
                      "Average ratings match; only completed sessions are rated")

    sorted_ok = True
    for m in members:
        starts = [b["start"] for b in await mentor_bookings(db, m["id"])]
        sorted_ok = sorted_ok and starts == sorted(starts)
    a["mentor_sorted"] = _r(sorted_ok, "Mentor Desk lists bookings by start time (earliest first)")
    a["offer_slots"] = _r(all(o["slots"] for o in offers_raw), "Every offer has at least one slot")
    earn = Counter(e["booking_id"] for e in ledger if e["type"] == "EARNING")
    completed = [b for b in bookings if b["status"] == "COMPLETED"]
    ok = all(earn[b["id"]] == 1 for b in completed) and all(earn[i] == 0 for i in booking_ids - {b["id"] for b in completed})
    a["earnings"] = _r(ok, f"{len(completed)} completed session(s) credited once; nothing else credited", pending=not completed)
    a["complete_after_start"] = _r(all(parse_dt(b["completed_at"]) >= parse_dt(b["start"]) for b in completed),
                                   "Every completion happened after its start time", pending=not completed)
    return a


async def _expect(coro, code):
    try:
        await coro
    except RuleError as e:
        assert e.code == code, f"expected {code}, got {e.code}: {e.message}"
        return e.message
    raise AssertionError(f"Action was allowed but should be blocked ({code})")


async def _balance(db, mid):
    return (await db.members.find_one({"id": mid}))["balance"]


async def run_selftest(client, base_name, ensure_indexes, mongo_url):
    db = client[f"{base_name}_selftest"]
    for c in SANDBOX_COLLECTIONS:
        await db[c].delete_many({})
    await ensure_indexes(db)
    T0 = utcnow().replace(second=0, microsecond=0)

    def h(x):
        return iso(T0 + timedelta(hours=x))

    def offer(cost, slots, title="Sandbox Offer"):
        return {"title": title, "description": "Sandbox test offer description", "category": "Programming",
                "level": "Beginner", "cost": cost, "duration": 60, "slots": slots}

    A = (await create_member(db, "Sandbox Learner A", T0))["id"]
    B = (await create_member(db, "Sandbox Mentor B", T0))["id"]
    C = (await create_member(db, "Sandbox Learner C", T0))["id"]
    o3 = await create_offer(db, B, offer(3, [h(24), h(48), h(72)]), T0)
    o1 = await create_offer(db, B, offer(1, [h(26), h(50), h(74)]), T0)
    o10 = await create_offer(db, B, offer(10, [h(30)]), T0)
    ctx = {}
    results = []

    async def t1():
        ctx["b"] = await book_session(db, A, o3["id"], o3["slots"][0]["id"], T0)
        bal = await _balance(db, A)
        assert bal == 7, f"balance {bal}"
        return f"10 − 3 = {bal} credits, booking {ctx['b']['id']}"

    async def t2():
        return await _expect(book_session(db, A, o10["id"], o10["slots"][0]["id"], T0), "INSUFFICIENT_CREDITS")

    async def t3():
        return await _expect(book_session(db, B, o3["id"], o3["slots"][1]["id"], T0), "SELF_BOOKING")

    async def t4():
        return await _expect(book_session(db, C, o3["id"], o3["slots"][0]["id"], T0), "SLOT_OCCUPIED")

    async def t5():
        await book_session(db, A, o1["id"], o1["slots"][0]["id"], T0)
        await book_session(db, A, o1["id"], o1["slots"][1]["id"], T0)
        return await _expect(book_session(db, A, o1["id"], o1["slots"][2]["id"], T0), "MAX_ACTIVE")

    async def t6():
        ctx["c"] = await book_session(db, C, o3["id"], o3["slots"][1]["id"], T0)
        ox = await create_offer(db, A, offer(1, [h(48.5)]), T0)
        return await _expect(book_session(db, C, ox["id"], ox["slots"][0]["id"], T0), "OVERLAP")

    async def t7():
        res = await cancel_booking(db, C, ctx["c"]["id"], T0)
        o = await db.offers.find_one({"id": o3["id"]})
        bal = await _balance(db, C)
        assert res["refund"] == 3 and bal == 10, f"refund {res['refund']}, balance {bal}"
        assert o["slots"][1]["booking_id"] is None, "slot not released"
        return "Refunded 3 of 3; balance back to 10; slot released"

    async def t8():
        on = await create_offer(db, B, offer(3, [h(1)]), T0)
        b = await book_session(db, C, on["id"], on["slots"][0]["id"], T0)
        res = await cancel_booking(db, C, b["id"], T0)
        bal = await _balance(db, C)
        assert res["refund"] == 1 and bal == 8, f"refund {res['refund']}, balance {bal}"
        return "3-credit session cancelled 1h before: refund floor(1.5) = 1"

    async def t10():
        msg = await _expect(complete_booking(db, B, ctx["b"]["id"], T0), "TOO_EARLY")
        assert await _balance(db, B) == 10, "mentor credited early"
        return msg

    async def t11():
        await complete_booking(db, B, ctx["b"]["id"], T0 + timedelta(hours=25))
        bal = await _balance(db, B)
        assert bal == 13, f"mentor balance {bal}"
        return "Mentor balance 10 → 13 after completion"

    async def t9():
        return await _expect(cancel_booking(db, A, ctx["b"]["id"], T0), "ALREADY_COMPLETED")

    async def t17():
        return await _expect(complete_booking(db, B, ctx["c"]["id"], T0 + timedelta(hours=49)), "CANCELLED")

    async def t12():
        res = await rate_booking(db, A, ctx["b"]["id"], 5)
        assert res["offer_rating_avg"] == 5.0, "average not updated"
        return await _expect(rate_booking(db, A, ctx["b"]["id"], 4), "DUPLICATE_RATING")

    async def t13():
        await _expect(create_offer(db, B, offer(2, []), T0), "NO_SLOTS")
        return await _expect(create_offer(db, B, offer(2, [h(-3)]), T0), "PAST_SLOT")

    async def t15():
        op = await create_offer(db, B, offer(1, [h(-2), h(24 * 8)]), T0, validate_slots=False)
        await _expect(book_session(db, C, op["id"], op["slots"][0]["id"], T0), "PAST_SLOT")
        return await _expect(book_session(db, C, op["id"], op["slots"][1]["id"], T0), "OUT_OF_WINDOW")

    async def t16():
        await _expect(create_offer(db, B, offer(0, [h(5)]), T0), "RULE_VIOLATION")
        ok = await create_offer(db, B, offer(2, [h(5), h(30)]), T0)
        return f"Valid offer {ok['id']} created; invalid cost rejected"

    async def t18():
        return await _expect(post_entry(db, B, "EARNING", 3, ctx["b"], T0), "DUPLICATE")

    async def t14():
        fresh = AsyncIOMotorClient(mongo_url)
        try:
            fdb = fresh[db.name]
            b = await fdb.bookings.find_one({"id": ctx["b"]["id"]})
            bal = (await fdb.members.find_one({"id": A}))["balance"]
            assert b["status"] == "COMPLETED" and b["rating"] == 5 and bal == 5, "data not persisted"
            return f"New DB connection reads booking {b['id']} COMPLETED ★5, learner balance {bal}"
        finally:
            fresh.close()

    tests = [
        ("T1", "3-credit booking from 10 credits leaves 7", t1),
        ("T2", "Insufficient balance is blocked", t2),
        ("T3", "Self-booking is blocked", t3),
        ("T4", "Occupied slot is blocked", t4),
        ("T5", "Fourth active booking is blocked", t5),
        ("T6", "Overlapping booking is blocked", t6),
        ("T7", "Full refund (≥ 2h before) and slot release", t7),
        ("T8", "50% refund rounded down (< 2h before)", t8),
        ("T10", "Mentor cannot complete early", t10),
        ("T11", "Mentor earns credits after completion", t11),
        ("T9", "Completed session cannot be cancelled", t9),
        ("T17", "Cancelled session cannot be completed", t17),
        ("T12", "Duplicate rating is blocked; average updated", t12),
        ("T13", "Offer without a future slot is rejected", t13),
        ("T15", "Past and beyond-7-day slots are blocked", t15),
        ("T16", "Valid offer is created; invalid fields rejected", t16),
        ("T18", "Duplicate ledger transaction is blocked", t18),
        ("T14", "Data persists across a fresh connection (refresh)", t14),
    ]
    for tid, name, fn in tests:
        try:
            detail = await fn()
            results.append({"id": tid, "name": name, "status": "passed", "detail": detail})
        except Exception as exc:  # report every failure instead of stopping
            results.append({"id": tid, "name": name, "status": "failed", "detail": str(exc) or type(exc).__name__})
    for c in SANDBOX_COLLECTIONS:
        await db[c].delete_many({})
    return {"ran_at": iso(utcnow()), "results": results}


# section, marks, requirement label, sources (audit keys or self-test ids)
REQUIREMENTS = [
    ("Marketplace", 15, [
        ("Minimum 12 skill offers", ["offers12"]),
        ("Search by title and mentor", ["search"]),
        ("Category and level filters", ["filters"]),
        ("Sort by cost and rating", ["sort"]),
        ("Fully Booked status", ["fully_booked"]),
        ("Prevent self-booking", ["self_booking", "T3"]),
    ]),
    ("Credit Wallet", 15, [
        ("10 starting credits for every new member", ["start10"]),
        ("Current balance", ["balance"]),
        ("Booking, Refund and Earning ledger", ["ledger_types"]),
        ("Correct balance calculation", ["balance", "T1"]),
        ("Transaction dates and related sessions", ["ledger_links"]),
        ("No duplicate transactions", ["no_dupes", "T18"]),
    ]),
    ("Session Booking", 20, [
        ("Future slots within 7 days", ["window", "T15"]),
        ("One learner per slot", ["one_per_slot", "T4"]),
        ("Unique booking ID", ["unique_ids"]),
        ("Immediate credit deduction", ["T1"]),
        ("Insufficient credit validation", ["T2"]),
        ("Occupied and past slot validation", ["T4", "T15"]),
        ("Maximum 3 active bookings", ["max3", "T5"]),
        ("Overlapping booking validation", ["no_overlap", "T6"]),
        ("Self-booking prevention", ["T3"]),
    ]),
    ("My Sessions", 15, [
        ("Booking ID and session information", ["session_info"]),
        ("Booked, Completed and Cancelled statuses", ["statuses"]),
        ("Full refund at least 2 hours before start", ["T7"]),
        ("50% refund less than 2 hours before start", ["T8"]),
        ("Refund rounded down", ["refunds", "T8"]),
        ("Release cancelled slots", ["released", "T7"]),
        ("Completed session cannot be cancelled", ["T9"]),
        ("One rating per completed session", ["T12"]),
        ("Update average ratings", ["ratings", "T12"]),
    ]),
    ("Mentor Desk", 10, [
        ("Create valid skill offers", ["T16"]),
        ("Require at least one future slot", ["offer_slots", "T13"]),
        ("Show mentor bookings sorted by start time", ["mentor_sorted"]),
        ("Complete only after session start", ["complete_after_start", "T10"]),
        ("Credit mentor only after completion", ["earnings", "T11"]),
        ("Prevent completing cancelled sessions", ["T17"]),
    ]),
]


def build_progress(audit_results, selftest):
    tests = {r["id"]: r for r in (selftest or {}).get("results", [])}
    sections = []
    for name, marks, reqs in REQUIREMENTS:
        items = []
        for label, sources in reqs:
            evidence = []
            for s in sources:
                if s in audit_results:
                    evidence.append({"source": "Live data audit", **audit_results[s]})
                elif s in tests:
                    evidence.append({"source": f"Self-test {s}", "status": tests[s]["status"], "detail": tests[s]["detail"]})
                else:
                    evidence.append({"source": f"Self-test {s}", "status": "pending", "detail": "Run the self-test to verify"})
            st = [e["status"] for e in evidence]
            status = "failed" if "failed" in st else ("completed" if all(x == "passed" for x in st) else "pending")
            items.append({"label": label, "status": status, "evidence": evidence})
        sections.append({"name": name, "marks": marks, "items": items})
    flat = [i for s in sections for i in s["items"]]
    summary = {k: sum(1 for i in flat if i["status"] == k) for k in ("completed", "pending", "failed")}
    summary["total"] = len(flat)
    return {"sections": sections, "summary": summary, "selftest": selftest}
