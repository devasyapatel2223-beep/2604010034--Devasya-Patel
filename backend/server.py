import asyncio
import logging
import os
from contextlib import suppress
from pathlib import Path
from typing import List

from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI, Request
from fastapi.responses import JSONResponse
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from pymongo import ASCENDING, DESCENDING, IndexModel
from starlette.middleware.cors import CORSMiddleware

import services as svc
from exam import audit, build_progress, run_selftest
from seed import seed

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
ROLL_NUMBER = "2601040034"
client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]
logger = logging.getLogger("skillswap")
selftest_lock = asyncio.Lock()

INDEXES: dict[str, list[IndexModel]] = {
    "members": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "offers": [IndexModel([("id", ASCENDING)], name="id", unique=True), IndexModel([("mentor_id", ASCENDING)], name="mentor")],
    "bookings": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("learner_id", ASCENDING), ("status", ASCENDING)], name="learner_status"),
        IndexModel([("mentor_id", ASCENDING), ("start", ASCENDING)], name="mentor_start"),
    ],
    "ledger": [
        IndexModel([("booking_id", ASCENDING), ("type", ASCENDING), ("member_id", ASCENDING)], name="one_tx_per_booking", unique=True),
        IndexModel([("member_id", ASCENDING), ("created_at", DESCENDING)], name="member_created"),
    ],
}


async def ensure_indexes(target) -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await target[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


app = FastAPI(title="SkillSwap API")
api = APIRouter(prefix="/api")


@app.exception_handler(svc.RuleError)
async def rule_error_handler(_: Request, exc: svc.RuleError):
    return JSONResponse(status_code=exc.status, content={"detail": exc.message, "code": exc.code})


class BookingIn(BaseModel):
    learner_id: str
    offer_id: str
    slot_id: str


class ActorIn(BaseModel):
    member_id: str


class RateIn(BaseModel):
    member_id: str
    stars: int = Field(ge=1, le=5)


class OfferIn(BaseModel):
    mentor_id: str
    title: str
    description: str
    category: str
    level: str
    cost: int
    duration: int
    slots: List[str] = []


async def member_view(m: dict) -> dict:
    active = await db.bookings.count_documents({"learner_id": m["id"], "status": "BOOKED"})
    offers = await db.offers.count_documents({"mentor_id": m["id"]})
    return {**m, "active_bookings": active, "offer_count": offers}


@api.get("/")
async def root():
    return {"app": "SkillSwap", "roll_number": ROLL_NUMBER, "status": "ok"}


@api.get("/meta")
async def meta():
    return {
        "roll_number": ROLL_NUMBER, "categories": svc.CATEGORIES, "levels": svc.LEVELS, "durations": svc.DURATIONS,
        "starting_credits": svc.STARTING_CREDITS, "max_active": svc.MAX_ACTIVE_BOOKINGS,
        "window_days": svc.BOOKING_WINDOW_DAYS, "full_refund_hours": svc.FULL_REFUND_HOURS,
        "server_time": svc.iso(svc.utcnow()),
    }


@api.get("/members")
async def list_members():
    members = await db.members.find({}, {"_id": 0}).sort("created_at", 1).to_list(100)
    return [await member_view(m) for m in members]


@api.get("/members/{member_id}")
async def get_member(member_id: str):
    return await member_view(await svc.get_member(db, member_id))


@api.get("/members/{member_id}/ledger")
async def member_ledger(member_id: str):
    await svc.get_member(db, member_id)
    return await db.ledger.find({"member_id": member_id}, {"_id": 0}).sort("created_at", -1).to_list(1000)


@api.get("/members/{member_id}/bookings")
async def member_bookings(member_id: str):
    await svc.get_member(db, member_id)
    now = svc.utcnow()
    rows = await db.bookings.find({"learner_id": member_id}, {"_id": 0}).sort("start", -1).to_list(500)
    return [svc.present_booking(b, now) for b in rows]


@api.get("/members/{member_id}/mentor-bookings")
async def member_mentor_bookings(member_id: str):
    await svc.get_member(db, member_id)
    now = svc.utcnow()
    return [svc.present_booking(b, now) for b in await svc.mentor_bookings(db, member_id)]


@api.get("/members/{member_id}/offers")
async def member_offers(member_id: str):
    now = svc.utcnow()
    rows = await db.offers.find({"mentor_id": member_id}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return [svc.present_offer(o, now) for o in rows]


@api.get("/offers")
async def list_offers(q: str = "", category: str = "", level: str = "", sort: str = ""):
    now = svc.utcnow()
    rows = await db.offers.find({}, {"_id": 0}).sort("created_at", 1).to_list(500)
    return svc.filter_offers([svc.present_offer(o, now) for o in rows], q, category, level, sort)


@api.get("/offers/{offer_id}")
async def get_offer(offer_id: str):
    offer = await db.offers.find_one({"id": offer_id}, {"_id": 0})
    if not offer:
        raise svc.RuleError("Skill offer not found", 404, "NOT_FOUND")
    return svc.present_offer(offer, svc.utcnow())


@api.post("/offers", status_code=201)
async def create_offer(body: OfferIn):
    data = body.model_dump()
    offer = await svc.create_offer(db, data.pop("mentor_id"), data)
    return svc.present_offer(offer, svc.utcnow())


@api.post("/bookings", status_code=201)
async def create_booking(body: BookingIn):
    booking = await svc.book_session(db, body.learner_id, body.offer_id, body.slot_id)
    return svc.present_booking(booking, svc.utcnow())


@api.post("/bookings/{booking_id}/cancel")
async def cancel(booking_id: str, body: ActorIn):
    return await svc.cancel_booking(db, body.member_id, booking_id)


@api.post("/bookings/{booking_id}/complete")
async def complete(booking_id: str, body: ActorIn):
    return await svc.complete_booking(db, body.member_id, booking_id)


@api.post("/bookings/{booking_id}/rate")
async def rate(booking_id: str, body: RateIn):
    return await svc.rate_booking(db, body.member_id, booking_id, body.stars)


@api.get("/exam/progress")
async def exam_progress():
    latest = await db.exam_runs.find_one({"id": "latest"}, {"_id": 0, "id": 0})
    return build_progress(await audit(db), latest)


@api.post("/exam/self-test")
async def exam_selftest():
    async with selftest_lock:
        result = await run_selftest(client, DB_NAME, ensure_indexes, MONGO_URL)
    await db.exam_runs.update_one({"id": "latest"}, {"$set": result}, upsert=True)
    return build_progress(await audit(db), result)


@api.post("/demo/reset")
async def demo_reset():
    await seed(db)
    await db.exam_runs.delete_one({"id": "latest"})
    return {"status": "reset"}


app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")


async def boot():
    await ensure_indexes(db)
    if await db.members.count_documents({}) == 0:
        await seed(db)
        logger.info("Seeded SkillSwap demo data")


@app.on_event("startup")
async def startup():
    app.state.boot_task = asyncio.create_task(boot())


@app.on_event("shutdown")
async def shutdown():
    app.state.boot_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.boot_task
    client.close()
