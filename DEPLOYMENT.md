# Deployment

## Option A – Emergent (one click)
Use the **Deploy** button in Emergent. MongoDB, backend and frontend are provisioned automatically.

## Option B – Render / Railway + MongoDB Atlas + Vercel/Netlify
1. Create a free MongoDB Atlas cluster and copy its connection string.
2. **Backend** (Render "Web Service" or Railway):
   - Root: `backend`
   - Build: `pip install -r requirements.txt`
   - Start: `uvicorn server:app --host 0.0.0.0 --port $PORT --workers 1`
   - Env vars: `MONGO_URL=<atlas url>`, `DB_NAME=skillswap`, `CORS_ORIGINS=https://<your-frontend-domain>`
3. **Frontend** (Vercel / Netlify):
   - Root: `frontend`
   - Build: `yarn install && yarn build` · Output: `build`
   - Env var: `REACT_APP_BACKEND_URL=https://<your-backend-domain>`
   - Add an SPA rewrite so every path serves `index.html` (Netlify `_redirects`: `/* /index.html 200`; Vercel rewrites `/(.*)` → `/index.html`).
4. Open the frontend URL — demo data seeds itself on first backend start.

## Option C – single server (VPS)
Run MongoDB, start the backend with uvicorn behind nginx at `/api`, and serve `frontend/build` as static files with an `index.html` fallback.

Never commit real `.env` files; only `.env.example` is included.
