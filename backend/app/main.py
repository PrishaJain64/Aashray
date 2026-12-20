"""Aashray - application entry point.

Run from the ``backend`` folder:

    uvicorn app.main:app --reload

The same server provides the JSON API (``/api/...``) and the website:
``/`` (home page), ``/app`` (repair guide) and ``/login`` - one React app built
into ``frontend/dist`` - plus ``/assets/...`` (its JS and CSS) and ``/static/...``
(images from ``frontend/static``).
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import ASSETS_DIR, CORS_ORIGINS, STATIC_DIR
from app.routes import api_router, pages_router
from app.utils.errors import register_exception_handlers


def create_app() -> FastAPI:
    app = FastAPI(
        title="Aashray API",
        description="AI-powered affordable housing repair assistant",
        version="1.0.0"
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=CORS_ORIGINS,
        allow_credentials=True,   # the login cookie
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(app)

    app.include_router(api_router)
    app.include_router(pages_router)

    # Mounted last so it never shadows an API route.
    if ASSETS_DIR.is_dir():
        app.mount(
            "/assets",
            StaticFiles(directory=ASSETS_DIR),
            name="assets"
        )

    if STATIC_DIR.is_dir():
        app.mount(
            "/static",
            StaticFiles(directory=STATIC_DIR),
            name="static"
        )

    return app


app = create_app()