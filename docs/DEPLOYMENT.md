# CareMind AI — Deployment Guide

> **Note:** CareMind AI is an educational prototype using synthetic data. It is **not** a clinically validated healthcare product.

## Recommended Portfolio Architecture
- **Frontend:** **Vercel** (Next.js App Router, free Hobby tier).
- **Backend:** **Render** Web Service using [backend/Dockerfile](file:///d:/AI/caremind-ai/backend/Dockerfile) and [render.yaml](file:///d:/AI/caremind-ai/render.yaml).
- **Database:** **Render PostgreSQL** (SQLite is great for local development, but ephemeral filesystems on cloud hosts lose SQLite files on restart/redeploy).

## Step-by-Step Deployment

### 1. Deploy Backend on Render
1. Push your repository to GitHub (ensure `.env` and `.env.local` are **not** committed).
2. In Render, create a **PostgreSQL** database and copy its **Internal Database URL**.
3. Create a **New Blueprint** (using `render.yaml`) or **Web Service** pointing to `backend/` (`Dockerfile`).
4. Set environment variables in Render:
   - `DATABASE_URL` = your Render PostgreSQL URL
   - `GEMINI_API_KEY` = your Google AI Studio API key
   - `GEMINI_MODEL` = `gemini-3.5-flash-lite`
   - `GEMINI_EMBEDDING_MODEL` = `gemini-embedding-001`
   - `AUTH_SECRET_KEY` = a long random secret
   - `REQUIRE_AUTH` = `true`
   - `FRONTEND_ORIGIN` = `https://your-vercel-app.vercel.app`
5. Verify `GET https://your-render-app.onrender.com/api/v1/health` returns `{"status":"ok"}`.

### 2. Deploy Frontend on Vercel
1. Import the repository in Vercel and set **Root Directory** to `frontend`.
2. Set environment variable:
   - `NEXT_PUBLIC_API_BASE_URL` = `https://your-render-app.onrender.com/api/v1`
3. Deploy and verify the dashboard loads.
