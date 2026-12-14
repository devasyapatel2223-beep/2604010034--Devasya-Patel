"""Runs every exam rule scenario against an isolated sandbox database: `cd backend && python -m pytest tests -q`."""
import asyncio
import os
import sys
from pathlib import Path

from dotenv import load_dotenv

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
load_dotenv(Path(__file__).resolve().parents[1] / ".env")

from motor.motor_asyncio import AsyncIOMotorClient  # noqa: E402

from exam import run_selftest  # noqa: E402
from server import ensure_indexes  # noqa: E402


def test_all_exam_rules():
    async def go():
        client = AsyncIOMotorClient(os.environ["MONGO_URL"])
        try:
            return await run_selftest(client, os.environ["DB_NAME"], ensure_indexes, os.environ["MONGO_URL"])
        finally:
            client.close()

    result = asyncio.run(go())
    for r in result["results"]:
        print(f"{r['id']:>4} {r['status'].upper():7} {r['name']} — {r['detail']}")
    failed = [r for r in result["results"] if r["status"] != "passed"]
    assert not failed, failed
