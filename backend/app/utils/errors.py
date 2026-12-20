"""Exception handlers shared by the whole application."""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.core.exceptions import ImageValidationError


def register_exception_handlers(app: FastAPI) -> None:

    @app.exception_handler(ImageValidationError)
    async def image_validation_handler(
        request: Request, exc: ImageValidationError
    ):
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail},
        )
