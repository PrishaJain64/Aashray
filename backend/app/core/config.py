"""Central configuration for the Aashray backend.

Everything that depends on the environment (paths, limits, API keys, model
names) lives here so the rest of the code never reads ``os.environ`` directly.
"""

import os
from pathlib import Path

from dotenv import load_dotenv

# backend/app/core/config.py -> parents[2] == backend/
BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_DIR = BACKEND_DIR.parent

# Prefer backend/.env, but also pick up a .env higher up (e.g. project root).
load_dotenv(BACKEND_DIR / ".env")
load_dotenv()

# ---------------------------------------------------------------- frontend
FRONTEND_DIR = Path(os.getenv("FRONTEND_DIR", PROJECT_DIR / "frontend")).resolve()
STATIC_DIR = FRONTEND_DIR / "static"
TEMPLATES_DIR = FRONTEND_DIR / "templates"

# ----------------------------------------------------------------- uploads
UPLOAD_DIR = BACKEND_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

MAX_FILE_SIZE = 8 * 1024 * 1024  # 8 MB

# Pillow format name -> file extension
ALLOWED_FORMATS = {
    "JPEG": ".jpg",
    "PNG": ".png",
    "WEBP": ".webp",
}

# Pillow format name -> MIME type sent to Gemini
FORMAT_MIME_TYPES = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
}

# --------------------------------------------------------------- AI models
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite")

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = os.getenv("GROQ_MODEL", "qwen/qwen3.8-27b")

# -------------------------------------------------------------------- CORS
# The pages are normally served by this same app (same origin), so CORS is only
# needed if you open the frontend from another dev server (e.g. VS Code Live
# Server). Comma separated list in the environment.
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5500,http://127.0.0.1:5500,"
        "http://localhost:3000,http://127.0.0.1:3000",
    ).split(",")
    if origin.strip()
]
