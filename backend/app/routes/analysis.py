"""Step 1 - analyse a house photograph with Gemini."""

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool

from app.clients.gemini_client import analyze_image
from app.services.image_validator import validate_image

router = APIRouter(prefix="/api", tags=["Analysis"])


@router.post("/analyze-image")
async def analyze_house_image(file: UploadFile = File(...)):

    contents = await file.read()

    image = validate_image(contents)

    # The Gemini call blocks, so run it in a worker thread; otherwise it would
    # freeze the event loop (and every other request) while it waits.
    try:
        result = await run_in_threadpool(
            analyze_image, contents, image.mime_type
        )

        return {
            "success": True,
            "analysis": result.model_dump()
        }

    except Exception as e:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini analysis failed: {str(e)}"
        )
