"""SkillSwap business rules: the single place where credits and bookings change."""
import asyncio
import math
import uuid
from datetime import datetime, timezone, timedelta

from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

STARTING_CREDITS = 10
MAX_ACTIVE_BOOKINGS = 3
BOOKING_WINDOW_DAYS = 7
FULL_REFUND_HOURS = 2
CATEGORIES = ["Programming", "Design", "Data Science", "Languages", "Music", "Business"]
LEVELS = ["Beginner", "Intermediate", "Advanced"]
DURATIONS = [30, 45, 60, 90, 120]


class RuleError(Exception):
    def __init__(self, message: str, status: int = 400, code: str = "RULE_VIOLATION"):
        super().__init__(message)
        self.message = message
        self.status = status
        self.code = code


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).isoformat()


def parse_dt(value: str) -> datetime:
    dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def new_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8].upper()}"


def refund_for(cost: int, start: datetime, now: datetime) -> int:
    if start - now >= timedelta(hours=FULL_REFUND_HOURS):
        return cost
    return math.floor(cost * 0.5)


async def get_member(db, member_id: str) -> dict:
    member = await db.members.find_one({"id": member_id}, {"_id": 0})
    if not member:
        raise RuleError("Member not found", 404, "NOT_FOUND")
    return member


async def get_booking(db, booking_id: str) -> dict:
    booking = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
    if not booking:
        raise RuleError("Booking not found", 404, "NOT_FOUND")
    return booking


async def post_entry(db, member_id, entry_type, amount, booking, now, require_funds=False):
    """Move credits and write the matching ledger row; duplicates are rejected by a unique index."""
    flt = {"id": member_id}
    if require_funds:
        flt["balance"] = {"$gte": -amount}
    member = await db.members.find_one_and_update(
        flt, {"$inc": {"balance": amount}}, return_document=ReturnDocument.AFTER
    )
    if not member:
        return None
    entry = {
        "id": new_id("TX"),
        "member_id": member_id,
        "type": entry_type,
        "amount": amount,
        "booking_id": booking["id"],
        "offer_title": booking["offer_title"],
        "session_start": booking["start"],
        "balance_after": member["balance"],
        "created_at": iso(now),
    }
    try:
        await db.ledger.insert_one(dict(entry))
    except DuplicateKeyError:
        await db.members.update_one({"id": member_id}, {"$inc": {"balance": -amount}})
        raise RuleError("Duplicate transaction blocked", 409, "DUPLICATE")
    return entry


async def create_member(db, name: str, now=None, member_id=None, headline: str = "") -> dict:
    now = now or utcnow()
    member = {
        "id": member_id or new_id("MB"),
        "name": name,
        "headline": headline,
        "starting_credits": STARTING_CREDITS,
        "balance": STARTING_CREDITS,
        "created_at": iso(now),
    }
    await db.members.insert_one(dict(member))
    return member


def _validate_slots(slots, duration, now):
    if not slots:
        raise RuleError("Add at least one future time slot", 400, "NO_SLOTS")
    if len(slots) > 12:
        raise RuleError("A skill offer can have at most 12 slots")
    starts = []
    for raw in slots:
        try:
            start = parse_dt(raw)
        except (ValueError, AttributeError):
            raise RuleError(f"Invalid slot time: {raw}")
        if start <= now:
            raise RuleError("Every slot must be in the future", 400, "PAST_SLOT")
        if start > now + timedelta(days=BOOKING_WINDOW_DAYS):
            raise RuleError("Slots must be within the next 7 days", 400, "OUT_OF_WINDOW")
        starts.append(start)
    starts.sort()
    for a, b in zip(starts, starts[1:]):
        if b < a + timedelta(minutes=duration):
            raise RuleError("Slots in the same offer cannot overlap", 400, "SLOT_OVERLAP")
    return starts


async def create_offer(db, mentor_id: str, data: dict, now=None, validate_slots=True) -> dict:
    now = now or utcnow()
    mentor = await get_member(db, mentor_id)
    title = (data.get("title") or "").strip()
    description = (data.get("description") or "").strip()
    if not 3 <= len(title) <= 80:
        raise RuleError("Title must be 3–80 characters")
    if not 10 <= len(description) <= 500:
        raise RuleError("Description must be 10–500 characters")
    if data.get("category") not in CATEGORIES:
        raise RuleError("Choose a valid category")
    if data.get("level") not in LEVELS:
        raise RuleError("Choose a valid level")
    cost = data.get("cost")
    if not isinstance(cost, int) or isinstance(cost, bool) or not 1 <= cost <= 10:
        raise RuleError("Cost must be a whole number between 1 and 10 credits")
    duration = data.get("duration")
    if duration not in DURATIONS:
        raise RuleError("Duration must be 30, 45, 60, 90 or 120 minutes")
    raw_slots = data.get("slots") or []
    starts = _validate_slots(raw_slots, duration, now) if validate_slots else sorted(parse_dt(s) for s in raw_slots)
    if not starts:
        raise RuleError("Add at least one future time slot", 400, "NO_SLOTS")
    offer = {
        "id": new_id("OF"),
        "title": title,
        "description": description,
        "category": data["category"],
        "level": data["level"],
        "cost": cost,
        "duration": duration,
        "mentor_id": mentor_id,
        "mentor_name": mentor["name"],
        "rating_sum": data.get("rating_sum", 0),
        "rating_count": data.get("rating_count", 0),
        "rating_avg": round(data["rating_sum"] / data["rating_count"], 2) if data.get("rating_count") else 0,
        "slots": [{"id": new_id("SL"), "start": iso(s), "booking_id": None, "learner_id": None} for s in starts],
        "created_at": iso(now),
    }
    await db.offers.insert_one(dict(offer))
    return offer


_learner_locks: dict = {}


async def book_session(db, learner_id: str, offer_id: str, slot_id: str, now=None) -> dict:
    lock = _learner_locks.setdefault(learner_id, asyncio.Lock())
    async with lock:  # serialises one learner's bookings so max-3 and overlap checks can't race
        return await _book_session(db, learner_id, offer_id, slot_id, now)


async def _book_session(db, learner_id, offer_id, slot_id, now=None) -> dict:
    now = now or utcnow()
    learner = await get_member(db, learner_id)
    offer = await db.offers.find_one({"id": offer_id}, {"_id": 0})
    if not offer:
        raise RuleError("Skill offer not found", 404, "NOT_FOUND")
    if offer["mentor_id"] == learner_id:
        raise RuleError("You cannot book your own skill offer", 400, "SELF_BOOKING")
    slot = next((s for s in offer["slots"] if s["id"] == slot_id), None)
    if not slot:
        raise RuleError("Slot not found", 404, "NOT_FOUND")
    start = parse_dt(slot["start"])
    end = start + timedelta(minutes=offer["duration"])
    if start <= now:
        raise RuleError("This slot is in the past", 400, "PAST_SLOT")
    if start > now + timedelta(days=BOOKING_WINDOW_DAYS):
        raise RuleError("Only slots within the next 7 days can be booked", 400, "OUT_OF_WINDOW")
    if slot.get("booking_id"):
        raise RuleError("This slot is already booked", 409, "SLOT_OCCUPIED")
    active = await db.bookings.find({"learner_id": learner_id, "status": "BOOKED"}, {"_id": 0}).to_list(100)
    if len(active) >= MAX_ACTIVE_BOOKINGS:
        raise RuleError("You already have 3 active bookings (maximum)", 400, "MAX_ACTIVE")
    for b in active:
        if parse_dt(b["start"]) < end and start < parse_dt(b["end"]):
            raise RuleError(f"Overlaps your booking {b['id']} ({b['offer_title']})", 400, "OVERLAP")
    if learner["balance"] < offer["cost"]:
        raise RuleError(
            f"Insufficient credits: need {offer['cost']}, you have {learner['balance']}", 400, "INSUFFICIENT_CREDITS"
        )

    booking_id = new_id("SS")
    claimed = await db.offers.update_one(
        {"id": offer_id, "slots": {"$elemMatch": {"id": slot_id, "booking_id": None}}},
        {"$set": {"slots.$.booking_id": booking_id, "slots.$.learner_id": learner_id}},
    )
    if claimed.modified_count == 0:
        raise RuleError("This slot is already booked", 409, "SLOT_OCCUPIED")

    booking = {
        "id": booking_id,
        "offer_id": offer_id,
        "offer_title": offer["title"],
        "category": offer["category"],
        "slot_id": slot_id,
        "learner_id": learner_id,
        "learner_name": learner["name"],
        "mentor_id": offer["mentor_id"],
        "mentor_name": offer["mentor_name"],
        "start": iso(start),
        "end": iso(end),
        "duration": offer["duration"],
        "cost": offer["cost"],
        "status": "BOOKED",
        "refund": None,
        "rating": None,
        "created_at": iso(now),
        "cancelled_at": None,
        "completed_at": None,
    }
    entry = await post_entry(db, learner_id, "BOOKING", -offer["cost"], booking, now, require_funds=True)
    if not entry:
        await _release_slot(db, offer_id, slot_id)
        raise RuleError("Insufficient credits", 400, "INSUFFICIENT_CREDITS")
    await db.bookings.insert_one(dict(booking))
    return booking


async def _release_slot(db, offer_id, slot_id):
    await db.offers.update_one(
        {"id": offer_id, "slots.id": slot_id},
        {"$set": {"slots.$.booking_id": None, "slots.$.learner_id": None}},
    )


async def cancel_booking(db, learner_id: str, booking_id: str, now=None) -> dict:
    now = now or utcnow()
    booking = await get_booking(db, booking_id)
    if booking["learner_id"] != learner_id:
        raise RuleError("Only the learner who booked can cancel", 403, "FORBIDDEN")
    if booking["status"] == "COMPLETED":
        raise RuleError("Completed sessions cannot be cancelled", 400, "ALREADY_COMPLETED")
    if booking["status"] == "CANCELLED":
        raise RuleError("This session is already cancelled", 400, "ALREADY_CANCELLED")
    start = parse_dt(booking["start"])
    if start <= now:
        raise RuleError("This session has already started and can no longer be cancelled", 400, "STARTED")
    refund = refund_for(booking["cost"], start, now)
    updated = await db.bookings.update_one(
        {"id": booking_id, "status": "BOOKED"},
        {"$set": {"status": "CANCELLED", "refund": refund, "cancelled_at": iso(now)}},
    )
    if updated.modified_count == 0:
        raise RuleError("This session can no longer be cancelled", 409, "CONFLICT")
    await _release_slot(db, booking["offer_id"], booking["slot_id"])
    if refund > 0:
        await post_entry(db, learner_id, "REFUND", refund, booking, now)
    return {**booking, "status": "CANCELLED", "refund": refund, "cancelled_at": iso(now)}


async def complete_booking(db, mentor_id: str, booking_id: str, now=None) -> dict:
    now = now or utcnow()
    booking = await get_booking(db, booking_id)
    if booking["mentor_id"] != mentor_id:
        raise RuleError("Only the mentor of this session can complete it", 403, "FORBIDDEN")
    if booking["status"] == "CANCELLED":
        raise RuleError("Cancelled sessions cannot be completed", 400, "CANCELLED")
    if booking["status"] == "COMPLETED":
        raise RuleError("This session is already completed", 400, "ALREADY_COMPLETED")
    if now < parse_dt(booking["start"]):
        raise RuleError("A session can only be completed after it starts", 400, "TOO_EARLY")
    updated = await db.bookings.update_one(
        {"id": booking_id, "status": "BOOKED"},
        {"$set": {"status": "COMPLETED", "completed_at": iso(now)}},
    )
    if updated.modified_count == 0:
        raise RuleError("This session can no longer be completed", 409, "CONFLICT")
    await post_entry(db, mentor_id, "EARNING", booking["cost"], booking, now)
    return {**booking, "status": "COMPLETED", "completed_at": iso(now)}


async def rate_booking(db, learner_id: str, booking_id: str, stars: int) -> dict:
    booking = await get_booking(db, booking_id)
    if booking["learner_id"] != learner_id:
        raise RuleError("Only the learner can rate this session", 403, "FORBIDDEN")
    if booking["status"] != "COMPLETED":
        raise RuleError("Only completed sessions can be rated", 400, "NOT_COMPLETED")
    if not isinstance(stars, int) or isinstance(stars, bool) or not 1 <= stars <= 5:
        raise RuleError("Rating must be 1 to 5 stars")
    updated = await db.bookings.update_one({"id": booking_id, "rating": None}, {"$set": {"rating": stars}})
    if updated.modified_count == 0:
        raise RuleError("This session has already been rated", 409, "DUPLICATE_RATING")
    await db.offers.update_one(
        {"id": booking["offer_id"]},
        [
            {"$set": {"rating_sum": {"$add": ["$rating_sum", stars]}, "rating_count": {"$add": ["$rating_count", 1]}}},
            {"$set": {"rating_avg": {"$round": [{"$divide": ["$rating_sum", "$rating_count"]}, 2]}}},
        ],
    )
    offer = await db.offers.find_one({"id": booking["offer_id"]}, {"_id": 0, "rating_avg": 1, "rating_count": 1})
    return {**booking, "rating": stars, "offer_rating_avg": offer["rating_avg"], "offer_rating_count": offer["rating_count"]}


def present_offer(offer: dict, now: datetime) -> dict:
    window_end = now + timedelta(days=BOOKING_WINDOW_DAYS)
    slots = []
    for s in offer["slots"]:
        start = parse_dt(s["start"])
        state = "booked" if s.get("booking_id") else ("past" if start <= now else ("later" if start > window_end else "open"))
        slots.append({"id": s["id"], "start": s["start"], "state": state})
    open_count = sum(1 for s in slots if s["state"] == "open")
    out = {k: v for k, v in offer.items() if k != "slots"}
    out.update({"slots": slots, "open_slots": open_count, "fully_booked": open_count == 0})
    return out


async def mentor_bookings(db, mentor_id: str):
    return await db.bookings.find({"mentor_id": mentor_id}, {"_id": 0}).sort("start", 1).to_list(500)


SORTS = {
    "cost_asc": (lambda o: (o["cost"], -o["rating_avg"]), False),
    "cost_desc": (lambda o: (o["cost"], o["rating_avg"]), True),
    "rating_desc": (lambda o: (o["rating_avg"], -o["cost"]), True),
    "rating_asc": (lambda o: (o["rating_avg"], o["cost"]), False),
}


def filter_offers(offers, q="", category="", level="", sort=""):
    q = (q or "").strip().lower()
    out = [
        o for o in offers
        if (not q or q in o["title"].lower() or q in o["mentor_name"].lower())
        and (not category or o["category"] == category)
        and (not level or o["level"] == level)
    ]
    if sort in SORTS:
        key, reverse = SORTS[sort]
        out.sort(key=key, reverse=reverse)
    return out


def present_booking(booking: dict, now: datetime) -> dict:
    out = dict(booking)
    start = parse_dt(booking["start"])
    out["has_started"] = now >= start
    if booking["status"] == "BOOKED" and start > now:
        out["refund_if_cancelled"] = refund_for(booking["cost"], start, now)
        out["full_refund_eligible"] = start - now >= timedelta(hours=FULL_REFUND_HOURS)
    return out
