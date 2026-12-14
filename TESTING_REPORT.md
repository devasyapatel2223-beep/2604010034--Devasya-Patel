# SkillSwap – Testing Report

STUDENT ROLL NUMBER: 2601040034 · Run date: 2026-12-14

## How tests were run
1. `python -m pytest tests -q` in `backend/` → **26 passed, 0 failed**
   - `test_exam_rules.py` – runs the 18 rule scenarios in an isolated sandbox database
   - `test_skillswap_api.py` – HTTP tests against the running API (search, filters, sorts, fully booked, self-booking, occupied slot, insufficient credits, 404s, cancel/complete/rate flows)
2. Exam Progress page live audit → **36 / 36 requirements completed, 0 pending, 0 failed**

## Required test cases
| # | Test | Result |
|---|---|---|
| 1 | 3-credit booking from 10 credits leaves 7 | PASS |
| 2 | Insufficient balance is blocked | PASS |
| 3 | Self-booking is blocked | PASS |
| 4 | Occupied slot is blocked | PASS |
| 5 | Fourth active booking is blocked | PASS |
| 6 | Overlapping booking is blocked | PASS |
| 7 | Full refund works (≥ 2 h, slot released) | PASS |
| 8 | 50% refund with rounding down (3 → 1) | PASS |
| 9 | Completed session cannot be cancelled | PASS |
| 10 | Mentor cannot complete early | PASS |
| 11 | Mentor earns credits after completion (10 → 13) | PASS |
| 12 | Duplicate rating is blocked (average updated) | PASS |
| 13 | Empty-slot offer is rejected (also past-only slots) | PASS |
| 14 | Refresh preserves data (re-read via a new DB connection) | PASS |

Extra scenarios: past / beyond-7-day slot blocked, cancelled session cannot be completed,
valid offer created + invalid cost rejected, duplicate ledger transaction blocked — all PASS.

## Fixes made during testing
- Concurrent booking requests for one learner could race the max-3 / overlap checks → bookings per learner are now serialised (`services.book_session`).

## Known limitations
- Demo member switching is intentionally unauthenticated (exam: "No login is required").
- The per-learner booking lock is in-process; run a single backend worker (default).
