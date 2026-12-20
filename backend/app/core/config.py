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
STATIC_DIR = FRONTEND_DIR / "static"          # images (and the CSS the React app imports)
DIST_DIR = FRONTEND_DIR / "dist"              # the React app built with `npm run build`
ASSETS_DIR = DIST_DIR / "assets"              # its hashed JS / CSS / image files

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

# ----------------------------------------------------------------- accounts
# Users live in one Amazon DynamoDB table (the "Always Free" tier covers
# 25 GB and 25 read / 25 write capacity units per Region, with no expiry).
# AWS credentials are read by boto3 from AWS_ACCESS_KEY_ID and
# AWS_SECRET_ACCESS_KEY in the environment / .env file.
AWS_REGION = os.getenv("AWS_REGION", "ap-south-1")
DYNAMODB_USERS_TABLE = os.getenv("DYNAMODB_USERS_TABLE", "aashray_users")
# Only for a local DynamoDB (e.g. http://localhost:8000); leave empty for AWS.
DYNAMODB_ENDPOINT_URL = os.getenv("DYNAMODB_ENDPOINT_URL") or None

# ------------------------------------------------------------ photo history
# Every analysis a signed-in person runs is saved: the photo goes to an Amazon
# S3 bucket, the details (analysis, repair plan, prices, costs) to a DynamoDB
# table. With the docker-compose stack both run locally in LocalStack.
DYNAMODB_HISTORY_TABLE = os.getenv("DYNAMODB_HISTORY_TABLE", "aashray_history")
S3_BUCKET = os.getenv("S3_BUCKET", "aashray-photos")
# LocalStack serves S3 on the same endpoint as DynamoDB; empty means real AWS.
S3_ENDPOINT_URL = os.getenv("S3_ENDPOINT_URL") or DYNAMODB_ENDPOINT_URL
# DynamoDB items are limited to 400 KB; the saved details are kept below this.
HISTORY_MAX_DETAILS_BYTES = int(os.getenv("HISTORY_MAX_DETAILS_BYTES", str(300 * 1024)))

# Signs the login cookie. Required; generate one with:
#   python -c "import secrets; print(secrets.token_urlsafe(48))"
JWT_SECRET = os.getenv("JWT_SECRET")
JWT_EXPIRE_DAYS = int(os.getenv("JWT_EXPIRE_DAYS", "7"))

AUTH_COOKIE_NAME = "aashray_session"
# The cookie is always marked Secure on https. Set true to force it (for
# example behind a proxy that hides https from the app).
AUTH_COOKIE_SECURE = os.getenv("AUTH_COOKIE_SECURE", "").lower() in ("1", "true", "yes")

# Optional "Continue with Google". Create an OAuth *Web* client id in the
# Google Cloud console (see SETUP.md). Leave empty to hide the Google button.
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID") or None

# ------------------------------------------------------ password reset email
# Any SMTP server works (a Gmail "app password" is free). With SMTP_HOST
# empty, the reset link is printed in the server log instead (development).
APP_BASE_URL = os.getenv("APP_BASE_URL", "http://127.0.0.1:8000").rstrip("/")
RESET_TOKEN_MINUTES = int(os.getenv("RESET_TOKEN_MINUTES", "30"))
SMTP_HOST = os.getenv("SMTP_HOST") or None
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER") or None
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD") or None
MAIL_FROM = os.getenv("MAIL_FROM") or SMTP_USER