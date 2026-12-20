"""Validation of user-uploaded photographs.

The same checks were previously copied into two endpoints; they now live here.
"""

from dataclasses import dataclass
from io import BytesIO

from PIL import Image, UnidentifiedImageError

from app.core.config import ALLOWED_FORMATS, FORMAT_MIME_TYPES, MAX_FILE_SIZE
from app.core.exceptions import ImageValidationError


@dataclass(frozen=True)
class ValidatedImage:
    format: str      # Pillow format name: JPEG / PNG / WEBP
    mime_type: str   # e.g. image/jpeg
    extension: str   # e.g. .jpg
    width: int
    height: int
    size_bytes: int


def validate_image(contents: bytes) -> ValidatedImage:
    """Check size and *actual* image content (not the client's claimed type)."""

    if not contents:
        raise ImageValidationError(400, "Uploaded file is empty")

    if len(contents) > MAX_FILE_SIZE:
        raise ImageValidationError(413, "File size cannot exceed 8 MB")

    try:
        image = Image.open(BytesIO(contents))
        image.verify()

        # verify() leaves the image unusable, so open it again.
        image = Image.open(BytesIO(contents))
        image_format = image.format
        width, height = image.size

    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise ImageValidationError(400, "Invalid or corrupted image")

    if image_format not in ALLOWED_FORMATS:
        raise ImageValidationError(
            400, "Only JPEG, PNG and WEBP images are allowed"
        )

    return ValidatedImage(
        format=image_format,
        mime_type=FORMAT_MIME_TYPES[image_format],
        extension=ALLOWED_FORMATS[image_format],
        width=width,
        height=height,
        size_bytes=len(contents),
    )
