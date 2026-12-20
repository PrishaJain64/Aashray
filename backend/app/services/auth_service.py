"""Accounts: password hashing, the DynamoDB users table, Google sign-in,
password reset and login sessions.

Passwords are never stored. Each user keeps a salted scrypt hash (scrypt is
part of Python's standard library). A login is a signed token (JWT) that the
route puts in an httpOnly cookie, so the page's JavaScript never sees it.

The users table has one key: ``email`` (always lower case).
"""

import base64
import hashlib
import hmac
import logging
import os
import secrets
import time
from datetime import datetime, timezone
from urllib.parse import quote

import jwt
from botocore.exceptions import BotoCoreError, ClientError

from app.clients.dynamodb_client import get_users_table
from app.core import config
from app.services import email_service

log = logging.getLogger("aashray.auth")

SCRYPT_N, SCRYPT_R, SCRYPT_P = 2 ** 14, 8, 1
NAMES = {"#e": "email"}


# ------------------------------------------------------------------ errors
class AccountsUnavailable(Exception):
    """AWS / the token secret / Google is not set up or cannot be reached."""


class EmailTaken(Exception):
    """An account with this email already exists."""


class BadCredentials(Exception):
    """Wrong email or password (deliberately not more specific)."""


class BadResetToken(Exception):
    """The password reset link is wrong, used already or expired."""


class TooManyAttempts(Exception):
    """Too many failed attempts; try again later."""


# --------------------------------------------------------------- passwords
def _b64(raw: bytes) -> str:
    return base64.b64encode(raw).decode("ascii")


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.scrypt(
        password.encode("utf-8"), salt=salt,
        n=SCRYPT_N, r=SCRYPT_R, p=SCRYPT_P, dklen=32,
    )

    return f"scrypt${SCRYPT_N}${SCRYPT_R}${SCRYPT_P}${_b64(salt)}${_b64(digest)}"


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, n, r, p, salt, expected = stored.split("$")

        if scheme != "scrypt":
            return False

        digest = hashlib.scrypt(
            password.encode("utf-8"), salt=base64.b64decode(salt),
            n=int(n), r=int(r), p=int(p), dklen=32,
        )

        return hmac.compare_digest(digest, base64.b64decode(expected))

    except (ValueError, TypeError):
        return False


# Checked when the account is unknown, so a login for a missing account takes
# as long as one for a real account.
_DUMMY_HASH = hash_password("not-a-real-password")


# ---------------------------------------------------------- DynamoDB users
def _aws_error(error: Exception) -> AccountsUnavailable:
    # Details go to the server log, never to the browser.
    log.error("DynamoDB request failed: %s", error)

    return AccountsUnavailable("Accounts are not available right now")


def _error_code(error: ClientError) -> str:
    return error.response.get("Error", {}).get("Code", "")


def _get(email: str) -> dict | None:
    try:
        return get_users_table().get_item(Key={"email": email}).get("Item")

    except (ClientError, BotoCoreError) as error:
        raise _aws_error(error) from error


def _put_new(item: dict) -> None:
    """Insert a user only if the email is new (atomic: no double sign-ups)."""

    try:
        get_users_table().put_item(
            Item=item,
            ConditionExpression="attribute_not_exists(#e)",
            ExpressionAttributeNames=NAMES,
        )

    except ClientError as error:
        if _error_code(error) == "ConditionalCheckFailedException":
            raise EmailTaken() from error

        raise _aws_error(error) from error

    except BotoCoreError as error:
        raise _aws_error(error) from error


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def public_user(item: dict) -> dict:
    return {"name": item["name"], "email": item["email"]}


def create_user(name: str, email: str, password: str) -> dict:
    item = {
        "email": email,
        "name": name,
        "password_hash": hash_password(password),
        "created_at": _now(),
    }
    _put_new(item)

    return public_user(item)


def authenticate(email: str, password: str) -> dict:
    item = _get(email)

    # Google-only accounts have no password, so they fail like a wrong one.
    stored = (item or {}).get("password_hash") or _DUMMY_HASH
    valid = verify_password(password, stored)

    if not item or not valid:
        raise BadCredentials()

    return public_user(item)


# ----------------------------------------------------------- Google sign-in
def _verify_google(credential: str) -> dict:
    from google.oauth2 import id_token
    from google.auth.transport import requests as google_requests

    return id_token.verify_oauth2_token(
        credential, google_requests.Request(), config.GOOGLE_CLIENT_ID
    )


def google_sign_in(credential: str) -> dict:
    """Log in (or create the account) for a Google ID token."""

    if not config.GOOGLE_CLIENT_ID:
        log.error("GOOGLE_CLIENT_ID is not set; Google sign-in is disabled")
        raise AccountsUnavailable("Google sign-in is not available")

    from google.auth.exceptions import GoogleAuthError

    try:
        claims = _verify_google(credential)

    except ValueError as error:                       # bad / expired / wrong audience
        log.info("Rejected Google token: %s", error)
        raise BadCredentials() from error

    except GoogleAuthError as error:                  # e.g. Google's keys unreachable
        log.error("Google token check failed: %s", error)
        raise AccountsUnavailable("Google sign-in is not available") from error

    email = str(claims.get("email", "")).strip().lower()

    if not email or not claims.get("email_verified"):
        raise BadCredentials()

    item = _get(email)

    if item is None:
        item = {
            "email": email,
            "name": (claims.get("name") or email.split("@")[0])[:60],
            "provider": "google",
            "created_at": _now(),
        }

        try:
            _put_new(item)
        except EmailTaken:                            # created a moment ago elsewhere
            item = _get(email) or item

    return public_user(item)


# ---------------------------------------------------------- password reset
def _digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def start_password_reset(email: str) -> tuple[str, str] | None:
    """Store a one-time reset token for the account. None if no such account."""

    item = _get(email)

    if item is None:
        return None

    token = secrets.token_urlsafe(32)
    expires = int(time.time()) + config.RESET_TOKEN_MINUTES * 60

    try:
        get_users_table().update_item(
            Key={"email": email},
            UpdateExpression="SET reset_hash = :h, reset_expires = :x",
            ConditionExpression="attribute_exists(#e)",
            ExpressionAttributeNames=NAMES,
            ExpressionAttributeValues={":h": _digest(token), ":x": expires},
        )

    except (ClientError, BotoCoreError) as error:
        raise _aws_error(error) from error

    return token, item["name"]


def send_reset_email(email: str) -> None:
    """Background job: email a reset link if (and only if) the account exists.

    Runs after the response is sent and never raises, so the caller cannot
    tell from the response or its timing whether an account exists.
    """

    try:
        started = start_password_reset(email)

        if started is None:
            return

        token, name = started
        link = f"{config.APP_BASE_URL}/login?reset={quote(token)}&email={quote(email)}"

        email_service.send_email(
            email,
            "Reset your Aashray password / आश्रय पासवर्ड रीसेट",
            f"Hello {name},\n\n"
            "Use this link to choose a new Aashray password. "
            f"It works once and expires in {config.RESET_TOKEN_MINUTES} minutes:\n\n"
            f"{link}\n\n"
            "If you did not ask for this, you can ignore this email.\n\n"
            "नमस्ते, नया पासवर्ड चुनने के लिए ऊपर दिया लिंक खोलें। "
            "यदि आपने यह अनुरोध नहीं किया है तो इस ईमेल को अनदेखा करें।\n",
        )

    except Exception:                                 # noqa: BLE001 - logged, not shown
        log.exception("Could not send a password reset email")


def reset_password(email: str, token: str, new_password: str) -> dict:
    item = _get(email)
    stored = (item or {}).get("reset_hash")
    expires = int((item or {}).get("reset_expires") or 0)

    if (
        not item
        or not stored
        or expires < time.time()
        or not hmac.compare_digest(stored, _digest(token))
    ):
        raise BadResetToken()

    try:
        get_users_table().update_item(
            Key={"email": email},
            UpdateExpression="SET password_hash = :p REMOVE reset_hash, reset_expires",
            # Single use, even if two requests arrive together.
            ConditionExpression="reset_hash = :h",
            ExpressionAttributeValues={
                ":p": hash_password(new_password),
                ":h": stored,
            },
        )

    except ClientError as error:
        if _error_code(error) == "ConditionalCheckFailedException":
            raise BadResetToken() from error

        raise _aws_error(error) from error

    except BotoCoreError as error:
        raise _aws_error(error) from error

    return public_user(item)


# ---------------------------------------------------------------- sessions
def ensure_configured() -> None:
    """Fail before touching the database if logins cannot work."""

    if not config.JWT_SECRET:
        log.error("JWT_SECRET is not set; logins are disabled")
        raise AccountsUnavailable("Accounts are not available right now")


def make_token(user: dict) -> str:
    ensure_configured()

    now = int(time.time())

    return jwt.encode(
        {
            "sub": user["email"],
            "name": user["name"],
            "iat": now,
            "exp": now + config.JWT_EXPIRE_DAYS * 86400,
        },
        config.JWT_SECRET,
        algorithm="HS256",
    )


def user_from_token(token: str | None) -> dict | None:
    if not token or not config.JWT_SECRET:
        return None

    try:
        data = jwt.decode(token, config.JWT_SECRET, algorithms=["HS256"])

    except jwt.PyJWTError:
        return None

    return {"name": data.get("name", ""), "email": data.get("sub", "")}


def user_from_request(request) -> dict | None:
    """The signed-in user from the session cookie (or a Bearer token)."""

    token = request.cookies.get(config.AUTH_COOKIE_NAME)

    if not token:
        header = request.headers.get("authorization", "")

        if header.lower().startswith("bearer "):
            token = header[7:].strip()

    return user_from_token(token)


# ---------------------------------------------------- attempt rate limiting
# In memory, per server process: enough to stop password guessing and mail
# bombing on a small deployment.
WINDOW_SECONDS = 15 * 60
MAX_FAILS_PER_ACCOUNT = 5     # one account (or action) from one address
MAX_FAILS_PER_ADDRESS = 30    # one address, anything

_fails: dict[str, list[float]] = {}


def _recent(key: str) -> list[float]:
    cutoff = time.time() - WINDOW_SECONDS
    kept = [t for t in _fails.get(key, []) if t > cutoff]

    if kept:
        _fails[key] = kept
    else:
        _fails.pop(key, None)

    return kept


def check_login_allowed(ip: str, who: str) -> None:
    if (
        len(_recent(f"{ip}|{who}")) >= MAX_FAILS_PER_ACCOUNT
        or len(_recent(ip)) >= MAX_FAILS_PER_ADDRESS
    ):
        raise TooManyAttempts()


def record_login_failure(ip: str, who: str) -> None:
    now = time.time()

    for key in (f"{ip}|{who}", ip):
        _fails.setdefault(key, []).append(now)


def clear_login_failures(ip: str, who: str) -> None:
    _fails.pop(f"{ip}|{who}", None)