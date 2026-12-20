"""Register, log in (password or Google), reset password, log out, "who am I"."""

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request, Response

from app.core import config
from app.schemas.auth import (
    ForgotPasswordRequest,
    GoogleRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
)
from app.services import auth_service as auth

router = APIRouter(prefix="/api/auth", tags=["Auth"])

UNAVAILABLE = "Accounts are not available right now. Please try again later."
TOO_MANY = "Too many attempts. Please wait a few minutes and try again."


def _ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def _start_session(request: Request, response: Response, user: dict) -> None:
    response.set_cookie(
        key=config.AUTH_COOKIE_NAME,
        value=auth.make_token(user),
        max_age=config.JWT_EXPIRE_DAYS * 86400,
        httponly=True,        # not readable by JavaScript
        samesite="lax",       # not sent with other sites' forms
        secure=config.AUTH_COOKIE_SECURE or request.url.scheme == "https",
        path="/",
    )


def _throttle(ip: str, who: str) -> None:
    try:
        auth.check_login_allowed(ip, who)

    except auth.TooManyAttempts:
        raise HTTPException(status_code=429, detail=TOO_MANY)


@router.get("/config")
def public_config():
    """What the login page needs to know (the Google client id is public)."""

    return {"google_client_id": config.GOOGLE_CLIENT_ID}


@router.post("/register", status_code=201)
def register(body: RegisterRequest, request: Request, response: Response):
    try:
        auth.ensure_configured()
        user = auth.create_user(body.name, body.email, body.password)
        _start_session(request, response, user)

    except auth.EmailTaken:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists. Please log in.",
        )

    except auth.AccountsUnavailable:
        raise HTTPException(status_code=503, detail=UNAVAILABLE)

    return {"success": True, "user": user}


@router.post("/login")
def login(body: LoginRequest, request: Request, response: Response):
    ip = _ip(request)
    _throttle(ip, body.email)

    try:
        auth.ensure_configured()
        user = auth.authenticate(body.email, body.password)

    except auth.BadCredentials:
        auth.record_login_failure(ip, body.email)
        raise HTTPException(
            status_code=401,
            detail="Email or password is incorrect.",
        )

    except auth.AccountsUnavailable:
        raise HTTPException(status_code=503, detail=UNAVAILABLE)

    _start_session(request, response, user)
    auth.clear_login_failures(ip, body.email)

    return {"success": True, "user": user}


@router.post("/google")
def google(body: GoogleRequest, request: Request, response: Response):
    ip = _ip(request)
    _throttle(ip, "google")

    try:
        auth.ensure_configured()
        user = auth.google_sign_in(body.credential)

    except auth.BadCredentials:
        auth.record_login_failure(ip, "google")
        raise HTTPException(status_code=401, detail="Google sign-in failed.")

    except auth.AccountsUnavailable:
        raise HTTPException(status_code=503, detail=UNAVAILABLE)

    _start_session(request, response, user)

    return {"success": True, "user": user}


@router.post("/forgot-password")
def forgot_password(
    body: ForgotPasswordRequest,
    request: Request,
    background: BackgroundTasks,
):
    """Always answers the same, so it cannot be used to find who has an account."""

    ip = _ip(request)
    _throttle(ip, "forgot")
    auth.record_login_failure(ip, "forgot")      # counts every request

    background.add_task(auth.send_reset_email, body.email)

    return {"success": True}


@router.post("/reset-password")
def reset_password(
    body: ResetPasswordRequest,
    request: Request,
    response: Response,
):
    ip = _ip(request)
    _throttle(ip, "reset")

    try:
        auth.ensure_configured()
        user = auth.reset_password(body.email, body.token, body.password)

    except auth.BadResetToken:
        auth.record_login_failure(ip, "reset")
        raise HTTPException(
            status_code=400,
            detail="This reset link is invalid or has expired.",
        )

    except auth.AccountsUnavailable:
        raise HTTPException(status_code=503, detail=UNAVAILABLE)

    _start_session(request, response, user)

    return {"success": True, "user": user}


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(config.AUTH_COOKIE_NAME, path="/")

    return {"success": True}


@router.get("/me")
def me(request: Request):
    """The signed-in user, or ``{"user": null}`` (not an error) when logged out."""

    return {"user": auth.user_from_request(request)}