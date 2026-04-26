import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware


def get_allowed_origins() -> list[str]:
    raw_origins = os.getenv(
        "CORS_ALLOW_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    )
    return [origin.strip() for origin in raw_origins.split(",") if origin.strip()]


app = FastAPI(
    title="MotionScore API",
    version="0.1.0",
    summary="Backend scaffold for future movement analysis features",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/version")
def version() -> dict[str, str]:
    return {"name": "motionscore-api", "version": app.version, "stage": "iteration-1"}


@app.get("/api/config")
def config() -> dict[str, object]:
    return {
        "exercise": "side-view squat",
        "frontend_mode": "browser-first",
        "features": [
            "live-webcam-preview",
            "backend-healthcheck",
            "future-pose-analysis-ready",
        ],
        "next_features": [
            "pose-estimation",
            "rep-counting",
            "form-score",
            "session-reporting",
        ],
    }
