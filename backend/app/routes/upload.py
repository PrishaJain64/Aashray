"""Image upload (stores the photograph on disk)."""

import uuid

from fastapi import APIRouter, File, UploadFile

from app.core.config import UPLOAD_DIR
from app.services.image_validator import validate_image

router = APIRouter(prefix="/api", tags=["Images"])


@router.post("/upload-test")
async def upload_test(file: UploadFile = File(...)):

    contents = await file.read()

    # Raises ImageValidationError (-> 400 / 413) for bad files.
    image = validate_image(contents)

    filename = f"{uuid.uuid4().hex}{image.extension}"
    (UPLOAD_DIR / filename).write_bytes(contents)

    return {
        "success": True,
        "message": "Image uploaded successfully",
        "filename": filename,
        "format": image.format,
        "width": image.width,
        "height": image.height,
        "size_kb": round(image.size_bytes / 1024, 2)
    }
