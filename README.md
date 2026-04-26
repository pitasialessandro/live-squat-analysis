# MotionScore

MotionScore is a web app for real-time squat analysis from a live webcam feed.

It runs pose tracking directly in the browser, draws a live skeleton overlay, and estimates squat state and repetition count from a side-view setup.

## What It Does

- starts the webcam directly in the browser
- detects human pose landmarks in real time with MediaPipe Tasks Vision
- draws a live skeleton overlay on top of the video feed
- tracks side-view squat motion
- estimates squat phase
- counts repetitions live
- shows simple real-time feedback based on the current movement

## Current Experience

The current version is optimized for a single user performing **bodyweight squats from a side view**.

For the best result:

- keep the full body visible in frame
- place the camera around hip height
- stand sideways to the camera
- start each rep from a stable standing position

## Tech Stack

- Frontend: Nuxt, Vue, Nuxt UI, TypeScript
- Pose tracking: MediaPipe Tasks Vision
- Backend: FastAPI

## Project Structure

- `frontend/` web app and live pose analysis UI
- `backend/` minimal API service for app configuration and future extensions

## Run Locally

### Backend

```bash
uv pip install -r requirements.txt
uvicorn backend.app.main:app --reload
```

Backend URL:

```text
http://127.0.0.1:8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend URL:

```text
http://127.0.0.1:3000
```

## Environment

Available environment variables are listed in `.env.example`.

- `NUXT_PUBLIC_API_BASE` frontend target for the backend API
- `CORS_ALLOW_ORIGINS` allowed origins for local frontend development

## API

The backend currently exposes a small set of endpoints:

- `GET /health`
- `GET /api/version`
- `GET /api/config`

## Notes

- pose inference currently runs client-side in the browser
- the app is currently tuned for side-view squat tracking only
- repetition counting is heuristic-based and intended for the live demo experience
