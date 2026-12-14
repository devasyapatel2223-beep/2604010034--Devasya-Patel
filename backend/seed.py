"""Fictional demo members and offers, generated relative to the current time."""
from datetime import timedelta

from services import book_session, cancel_booking, complete_booking, create_member, create_offer, iso, utcnow

MEMBERS = [
    ("MB-AARAV", "Aarav Mehta", "CS undergrad · Python & Git mentor"),
    ("MB-PRIYA", "Priya Sharma", "Product designer · Figma enthusiast"),
    ("MB-DANIEL", "Daniel Okafor", "MBA student · Debate club captain"),
    ("MB-MEI", "Mei Lin", "Data science postgrad · Mandarin native"),
    ("MB-SOFIA", "Sofia Rossi", "Music major · Frontend hobbyist"),
]

# key, mentor, title, description, category, level, cost, duration, rating_sum, rating_count, slot specs (day, utc hour)
OFFERS = [
    ("py", "MB-AARAV", "Python for Absolute Beginners", "Variables, loops and functions with friendly hands-on exercises.", "Programming", "Beginner", 2, 60, 23, 5, [(1, 5), (3, 9), (5, 12)]),
    ("git", "MB-AARAV", "Git & GitHub Workflow", "Branches, pull requests and resolving merge conflicts without fear.", "Programming", "Intermediate", 1, 45, 9, 2, [(2, 6), (4, 10)]),
    ("ui", "MB-PRIYA", "UI Design Fundamentals in Figma", "Layout, spacing, type and components — design your first app screen.", "Design", "Beginner", 3, 60, 14, 3, [(1, 8), (2, 11), (6, 7)]),
    ("ds", "MB-PRIYA", "Design Systems That Scale", "Tokens, variants and documentation for teams shipping fast.", "Design", "Advanced", 4, 90, 9, 2, [(3, 6), (5, 9)]),
    ("talk", "MB-DANIEL", "Public Speaking Confidence", "Structure, voice and body language for presentations and vivas.", "Business", "Intermediate", 3, 60, 19, 4, [(2, 9), (4, 12)]),
    ("pitch", "MB-DANIEL", "Pitch Deck Storytelling", "Turn an idea into a crisp 10-slide story investors remember.", "Business", "Advanced", 2, 45, 8, 2, [(3, 11), (6, 10)]),
    ("excel", "MB-DANIEL", "Excel Power Formulas", "XLOOKUP, pivot tables and dashboards for coursework and jobs.", "Business", "Beginner", 1, 30, 12, 3, [(1, 10), (2, 13), (5, 6)]),
    ("zh", "MB-MEI", "Conversational Mandarin", "Everyday phrases, tones and pronunciation for real conversations.", "Languages", "Beginner", 2, 60, 24, 5, [(3, 4), (4, 8), (6, 12)]),
    ("ml", "MB-MEI", "Machine Learning Bootcamp", "From regression to neural networks with scikit-learn notebooks.", "Data Science", "Advanced", 6, 120, 14, 3, [(2, 4), (5, 4)]),
    ("sql", "MB-MEI", "SQL for Data Analysis", "Joins, window functions and analysing real datasets step by step.", "Data Science", "Intermediate", 3, 60, 17, 4, [(1, 12), (4, 5), (6, 5)]),
    ("guitar", "MB-SOFIA", "Acoustic Guitar Basics", "Chords, strumming patterns and your first full song.", "Music", "Beginner", 2, 45, 13, 3, [(2, 12), (4, 14)]),
    ("theory", "MB-SOFIA", "Music Theory Essentials", "Scales, intervals and chord progressions explained by ear.", "Music", "Intermediate", 2, 60, 7, 2, [(1, 13), (3, 13)]),
    ("it", "MB-SOFIA", "Italian for Travellers", "Order food, ask directions and chat like a local in Italy.", "Languages", "Beginner", 1, 30, 5, 1, [(2, 7), (5, 11)]),
    ("react", "MB-SOFIA", "React Hooks Deep Dive", "useState, useEffect and custom hooks with real component patterns.", "Programming", "Advanced", 4, 90, 9, 2, [(3, 7), (6, 9)]),
]


def _at(now, day, hour):
    return (now + timedelta(days=day)).replace(hour=hour, minute=0, second=0, microsecond=0)


async def seed(db):
    now = utcnow().replace(second=0, microsecond=0)
    for collection in ("members", "offers", "bookings", "ledger"):
        await db[collection].delete_many({})
    for mid, name, headline in MEMBERS:
        await create_member(db, name, now - timedelta(days=10), mid, headline)

    started = now - timedelta(minutes=30)
    yesterday = now - timedelta(days=1, hours=2)
    soon = now + timedelta(hours=1)
    extra = {"ui": [started], "pitch": [yesterday], "talk": [soon]}

    offers = {}
    for key, mentor, title, desc, cat, lvl, cost, dur, rsum, rcount, specs in OFFERS:
        starts = [_at(now, d, h) for d, h in specs] + extra.get(key, [])
        offers[key] = await create_offer(
            db, mentor,
            {"title": title, "description": desc, "category": cat, "level": lvl, "cost": cost,
             "duration": dur, "slots": [iso(s) for s in starts], "rating_sum": rsum, "rating_count": rcount},
            now - timedelta(days=9), validate_slots=False,
        )

    def slot(key, start):
        return next(s["id"] for s in offers[key]["slots"] if s["start"] == iso(start))

    # Aarav: in-progress session (Priya can complete), completed + unrated, upcoming, and a refunded cancellation.
    await book_session(db, "MB-AARAV", offers["ui"]["id"], slot("ui", started), now - timedelta(days=1))
    done = await book_session(db, "MB-AARAV", offers["pitch"]["id"], slot("pitch", yesterday), now - timedelta(days=3))
    await complete_booking(db, "MB-DANIEL", done["id"], yesterday + timedelta(minutes=50))
    await book_session(db, "MB-AARAV", offers["zh"]["id"], slot("zh", _at(now, 3, 4)), now - timedelta(hours=20))
    it = await book_session(db, "MB-AARAV", offers["it"]["id"], slot("it", _at(now, 2, 7)), now - timedelta(days=2))
    await cancel_booking(db, "MB-AARAV", it["id"], now - timedelta(days=1, hours=5))
    # Mei: session starting in ~1 hour (50% refund window) and one guitar slot.
    await book_session(db, "MB-MEI", offers["talk"]["id"], slot("talk", soon), now - timedelta(hours=6))
    await book_session(db, "MB-MEI", offers["guitar"]["id"], slot("guitar", _at(now, 2, 12)), now - timedelta(hours=5))
    # Daniel takes the other guitar slot, making that offer Fully Booked.
    await book_session(db, "MB-DANIEL", offers["guitar"]["id"], slot("guitar", _at(now, 4, 14)), now - timedelta(hours=4))
