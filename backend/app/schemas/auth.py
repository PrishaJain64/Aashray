"""Request bodies for the account endpoints."""

from pydantic import BaseModel, Field, field_validator

EMAIL_PATTERN = r"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$"


class _EmailBody(BaseModel):
    """Base for bodies with an email: trimmed and lower-cased before checking."""

    email: str = Field(max_length=254, pattern=EMAIL_PATTERN)

    @field_validator("email", mode="before")
    @classmethod
    def clean_email(cls, value):
        return value.strip().lower() if isinstance(value, str) else value


class RegisterRequest(_EmailBody):

    name: str = Field(min_length=1, max_length=60)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        value = " ".join(value.split())

        if not value:
            raise ValueError("Name is required")

        return value


class LoginRequest(_EmailBody):

    password: str = Field(min_length=1, max_length=128)


class GoogleRequest(BaseModel):

    credential: str = Field(min_length=20, max_length=4096)


class ForgotPasswordRequest(_EmailBody):
    pass


class ResetPasswordRequest(_EmailBody):

    token: str = Field(min_length=20, max_length=200)
    password: str = Field(min_length=8, max_length=128)