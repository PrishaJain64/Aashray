"""Small domain exceptions that the routes translate into HTTP responses."""


class AIConfigError(RuntimeError):
    """An AI provider is not configured (for example a missing API key)."""


class ImageValidationError(Exception):
    """The uploaded file is not an acceptable image."""

    def __init__(self, status_code: int, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail
