"""Routes that serve the HTML pages of the frontend."""

from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from app.core.config import TEMPLATES_DIR

router = APIRouter(include_in_schema=False)

# Pages change while developing; always revalidate them.
NO_CACHE = {"Cache-Control": "no-cache"}


def _page(name: str) -> FileResponse:
    path: Path = TEMPLATES_DIR / name

    if not path.is_file():
        raise HTTPException(
            status_code=404,
            detail=f"Frontend page not found: {name}",
        )

    return FileResponse(path, media_type="text/html", headers=NO_CACHE)


@router.get("/")
def home_page():
    """Landing page (home.html)."""
    return _page("home.html")


@router.get("/app")
def repair_page():
    """Repair guide / analysis page (main.html)."""
    return _page("main.html")


@router.get("/login")
def login_page():
    """Login / register / reset password page (login.html)."""
    return _page("login.html")