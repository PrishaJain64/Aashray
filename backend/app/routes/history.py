"""Past analyses of the signed-in person: list, open, photo, update, delete."""

import json

from fastapi import APIRouter, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.concurrency import run_in_threadpool
from pydantic import ValidationError

from app.schemas.history import HistoryDetails
from app.services import auth_service as auth
from app.services import history_service as history
from app.services.image_validator import validate_image

router = APIRouter(prefix="/api/history", tags=["History"])

UNAVAILABLE = "History is not available right now. Please try again later."


def _email(request: Request) -> str:
    user = auth.user_from_request(request)

    if not user:
        raise HTTPException(status_code=401, detail="Please log in to see your history.")

    return user["email"]


async def _call(fn, *args):
    """Run a (blocking) storage call in a worker thread and map its errors."""

    try:
        return await run_in_threadpool(fn, *args)

    except history.NotFound:
        raise HTTPException(status_code=404, detail="This entry was not found.")

    except history.HistoryUnavailable:
        raise HTTPException(status_code=503, detail=UNAVAILABLE)


@router.get("")
async def list_history(request: Request):
    return {"success": True, "items": await _call(history.list_entries, _email(request))}


@router.post("", status_code=201)
async def save_photo(
    request: Request,
    file: UploadFile = File(...),
    data: str = Form("{}"),
):
    email = _email(request)
    contents = await file.read()
    image = validate_image(contents)               # 400 / 413 for bad files

    try:
        details = HistoryDetails(**json.loads(data)).model_dump()

    except (ValueError, ValidationError):
        raise HTTPException(status_code=422, detail="The saved details are not valid.")

    item = await _call(
        history.create, email, contents, image.extension, image.mime_type, details
    )

    return {"success": True, "item": item}


@router.put("/{entry_id}")
async def update_entry(entry_id: str, body: HistoryDetails, request: Request):
    item = await _call(history.update, _email(request), entry_id, body.model_dump())

    return {"success": True, "item": item}


@router.get("/{entry_id}")
async def get_entry(entry_id: str, request: Request):
    return {"success": True, "item": await _call(history.get_entry, _email(request), entry_id)}


@router.get("/{entry_id}/image")
async def get_photo(entry_id: str, request: Request):
    body, mime_type = await _call(history.get_image, _email(request), entry_id)

    return Response(
        content=body,
        media_type=mime_type,
        headers={"Cache-Control": "private, max-age=86400"},
    )


@router.delete("/{entry_id}")
async def delete_entry(entry_id: str, request: Request):
    await _call(history.delete, _email(request), entry_id)

    return {"success": True}
