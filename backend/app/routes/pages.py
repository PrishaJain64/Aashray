"""Routes that serve the React frontend.

The site is a single-page app (``frontend/`` built with ``npm run build`` into
``frontend/dist``). Every page address returns the same ``index.html``; React
Router then shows the right page in the browser.
"""

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from app.core.config import DIST_DIR

router = APIRouter(include_in_schema=False)

# Pages change while developing; always revalidate them.
NO_CACHE = {"Cache-Control": "no-cache"}


def _index() -> FileResponse:
    path = DIST_DIR / "index.html"

    if not path.is_file():
        raise HTTPException(
            status_code=503,
            detail=(
                "The frontend has not been built yet. Run `npm install` and "
                "`npm run build` in the frontend folder (or `npm run dev` "
                "and open http://localhost:5173)."
            ),
        )

    return FileResponse(path, media_type="text/html", headers=NO_CACHE)


@router.get("/")
def home_page():
    """Landing page."""
    return _index()


@router.get("/app")
def repair_page():
    """Repair guide / analysis page."""
    return _index()


@router.get("/login")
def login_page():
    """Login / register / reset password page."""
    return _index()


@router.get("/history")
def history_page():
    """Past analyses of the signed-in person."""
    return _index()


@router.get("/history/{entry_id}")
def history_entry_page(entry_id: str):
    """One past analysis in full."""
    return _index()
