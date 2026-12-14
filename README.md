# SkillSwap – Peer Skill Exchange & Time-Credit Platform

**STUDENT ROLL NUMBER: 2601040034**

SkillSwap is a peer skill-exchange marketplace where students trade time credits instead of money.
This is the upgraded version of the original Spring Boot + MySQL + vanilla JS project (kept for
reference in `legacy-springboot/`), rebuilt as **React + FastAPI (Python) + MongoDB** with every
exam requirement enforced on the server.

No login is required (as the exam brief says): pick a pre-made demo member from the top-right
dropdown — Aarav Mehta, Priya Sharma, Daniel Okafor, Mei Lin or Sofia Rossi.

## Pages (navigation)
Home · Marketplace · Wallet · My Sessions · Mentor Desk · Exam Progress

## Project structure
```
backend/
  server.py        REST routes (/api/...), indexes, startup seed
  services.py      ALL credit + booking rules (single source of truth)
  seed.py          fictional demo members, 14 offers, sample bookings (times relative to now)
  exam.py          live read-only audit + sandboxed rule self-test (18 scenarios)
  tests/           pytest: test_exam_rules.py (sandbox), test_skillswap_api.py (HTTP)
  requirements.txt
  .env.example
frontend/
  src/App.js, src/index.css
  src/pages/       Home, Marketplace, Wallet, Sessions, MentorDesk, ExamProgress, NotFound
  src/components/  Shell (top bar + animated sidebar), BookingModal, CancelModal, SkillCard,
                   RatingStars, RollNumberCard, MemberSwitcher, CreditPill, AnimatedNumber, OfferForm, ...
  src/components/ui/  shadcn/radix primitives
  package.json, yarn.lock, .env.example
legacy-springboot/  original uploaded project (DB password redacted)
TESTING_REPORT.md, DEPLOYMENT.md
```

## Requirements
- Python 3.11+
- Node.js 18+ and Yarn 1.x (`npm i -g yarn` once, then always use yarn)
- MongoDB 6+ running locally (or a MongoDB Atlas URL)

## Installation & run

### 1. Backend
```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # edit MONGO_URL / DB_NAME if needed
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```
On first start the database is empty, so demo data is seeded automatically.
API check: http://localhost:8001/api/  → `{"roll_number":"2601040034",...}`

> If `pip install` fails on `emergentintegrations` or another platform-only package, remove that
> line from requirements.txt — the app only needs fastapi, uvicorn, motor, pymongo, pydantic, python-dotenv.

### 2. Frontend
```bash
cd frontend
cp .env.example .env               # REACT_APP_BACKEND_URL=http://localhost:8001
yarn install
yarn start
```
Open http://localhost:3000

### 3. Tests
```bash
cd backend
python -m pytest tests -q          # backend must be running for test_skillswap_api.py
```
Or open **Exam Progress → Run rule self-test** in the browser.

## Business rules (backend/services.py)
| Rule | Value |
|---|---|
| Starting credits | 10 per member |
| Booking window | future slots within 7 days |
| One learner per slot | atomic slot claim |
| Booking ID | unique `SS-XXXXXXXX` |
| Max active bookings | 3 per learner |
| Overlap | blocked against learner's active bookings |
| Self-booking | blocked |
| Cancellation | ≥ 2 h before start → full refund; < 2 h → floor(50%); after start → blocked |
| Completion | mentor only, after start, never for cancelled sessions; mentor credited then |
| Ratings | 1–5, one per completed session, offer average updated |
| Duplicate transactions | unique index (booking, type, member) |

Balance always equals `10 + sum(ledger)`; the Exam Progress audit verifies this live.

## API summary (prefix `/api`)
`GET /meta` · `GET /members` · `GET /members/{id}` · `GET /members/{id}/ledger` ·
`GET /members/{id}/bookings` · `GET /members/{id}/mentor-bookings` · `GET /members/{id}/offers` ·
`GET /offers?q=&category=&level=&sort=cost_asc|cost_desc|rating_desc|rating_asc` · `POST /offers` ·
`POST /bookings` · `POST /bookings/{id}/cancel` · `POST /bookings/{id}/complete` · `POST /bookings/{id}/rate` ·
`GET /exam/progress` · `POST /exam/self-test` · `POST /demo/reset`

## Demo tips
- **Reset demo data** (Exam Progress) re-creates all demo data timed relative to now.
- Aarav has a session already in progress with Priya → switch to Priya → Mentor Desk → Complete (+3 credits).
- Aarav has a completed, unrated session → My Sessions → rate it.
- Mei has a session starting in ~1 hour → cancelling shows the 50% (rounded-down) refund.
- Sofia's "Acoustic Guitar Basics" is Fully Booked.
- Priya starts with a clean 10 credits → booking a 3-credit offer leaves 7.
