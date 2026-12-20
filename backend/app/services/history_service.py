"""Photo history: who analysed which photograph, and what the analysis said.

* The photograph is an object in S3:      ``<user-hash>/<id><ext>``
* Everything else is one DynamoDB item:   partition key ``user_email``,
  sort key ``id`` (a UTC timestamp + random suffix, so the newest sorts last
  and a query with ScanIndexForward=False returns the newest first).

The analysis, repair plan, prices and costs are kept as one JSON string in
``details`` (no float/Decimal trouble, and the shape can change freely). The
list screen only needs the small summary fields next to it.
"""

import hashlib
import json
import logging
import secrets
from datetime import datetime, timezone

from botocore.exceptions import BotoCoreError, ClientError

from app.clients.dynamodb_client import get_history_table
from app.clients.s3_client import bucket_name, get_s3
from app.core import config

log = logging.getLogger("aashray.history")

SEVERITY_ORDER = ["low", "medium", "high", "critical"]
DETAIL_KEYS = ("analysis", "plan", "prices", "costs", "geometry", "location")
# Dropped first (largest, and the 3D model can be regenerated) if too big.
SHRINK_ORDER = ("geometry", "prices")


class HistoryUnavailable(Exception):
    """AWS (or LocalStack) is not set up or cannot be reached."""


class NotFound(Exception):
    """No such history entry for this person."""


def _unavailable(error: Exception) -> HistoryUnavailable:
    log.error("History storage failed: %s", error)

    return HistoryUnavailable("History is not available right now")


def _code(error: ClientError) -> str:
    return error.response.get("Error", {}).get("Code", "")


def _prefix(email: str) -> str:
    # Keeps e-mail addresses out of object names.
    return hashlib.sha256(email.encode("utf-8")).hexdigest()[:24]


def _new_id() -> str:
    now = datetime.now(timezone.utc)

    return f"{now:%Y%m%dT%H%M%S}-{secrets.token_hex(4)}"


def _valid_id(entry_id: str) -> bool:
    return (
        isinstance(entry_id, str)
        and 10 <= len(entry_id) <= 40
        and all(c.isalnum() or c == "-" for c in entry_id)
    )


# ------------------------------------------------------------------ helpers
def _summary(details: dict) -> dict:
    """The few fields the list screen shows, derived from the analysis."""

    analysis = details.get("analysis") or {}
    damage = analysis.get("damage") or []
    severities = [d.get("severity") for d in damage if d.get("severity") in SEVERITY_ORDER]

    return {
        "housing_type": analysis.get("housing_type", "uncertain"),
        "problem_count": len(damage),
        "top_severity": max(severities, key=SEVERITY_ORDER.index) if severities else None,
        "problems": [str(d.get("problem", ""))[:120] for d in damage[:4]],
        "assessment": str(analysis.get("overall_assessment", ""))[:300],
    }


def _pack(details: dict) -> str:
    """JSON text for the item, shrunk to fit under DynamoDB's item limit."""

    details = {k: details[k] for k in DETAIL_KEYS if details.get(k) is not None}
    text = json.dumps(details, ensure_ascii=False, separators=(",", ":"))

    for key in SHRINK_ORDER:
        if len(text.encode("utf-8")) <= config.HISTORY_MAX_DETAILS_BYTES:
            break

        details.pop(key, None)
        text = json.dumps(details, ensure_ascii=False, separators=(",", ":"))

    return text


def _public(item: dict, with_details: bool) -> dict:
    out = {
        "id": item["id"],
        "created_at": item["created_at"],
        "updated_at": item.get("updated_at", item["created_at"]),
        "housing_type": item.get("housing_type", "uncertain"),
        "problem_count": int(item.get("problem_count", 0)),
        "top_severity": item.get("top_severity"),
        "problems": item.get("problems", []),
        "assessment": item.get("assessment", ""),
    }

    if with_details:
        try:
            out["details"] = json.loads(item.get("details") or "{}")
        except ValueError:
            out["details"] = {}

    return out


def _get_item(email: str, entry_id: str) -> dict:
    if not _valid_id(entry_id):
        raise NotFound()

    try:
        item = get_history_table().get_item(
            Key={"user_email": email, "id": entry_id}
        ).get("Item")

    except (ClientError, BotoCoreError) as error:
        raise _unavailable(error) from error

    if not item:
        raise NotFound()

    return item


def _ensure_bucket() -> None:
    """Make the bucket if it is missing (handy for LocalStack; harmless on AWS)."""

    s3 = get_s3()

    try:
        s3.head_bucket(Bucket=bucket_name())

    except ClientError as error:
        if _code(error) not in ("404", "NoSuchBucket", "NotFound"):
            raise

        kwargs = {}

        if config.AWS_REGION != "us-east-1":
            kwargs["CreateBucketConfiguration"] = {
                "LocationConstraint": config.AWS_REGION
            }

        s3.create_bucket(Bucket=bucket_name(), **kwargs)


# ------------------------------------------------------------------- public
def create(email: str, image: bytes, extension: str, mime_type: str, details: dict) -> dict:
    entry_id = _new_id()
    key = f"{_prefix(email)}/{entry_id}{extension}"
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")

    item = {
        "user_email": email,
        "id": entry_id,
        "created_at": now,
        "updated_at": now,
        "image_key": key,
        "image_type": mime_type,
        "details": _pack(details),
        **_summary(details),
    }

    try:
        _ensure_bucket()
        get_s3().put_object(
            Bucket=bucket_name(), Key=key, Body=image, ContentType=mime_type
        )

    except (ClientError, BotoCoreError) as error:
        raise _unavailable(error) from error

    try:
        get_history_table().put_item(Item=item)

    except (ClientError, BotoCoreError) as error:
        _delete_object(key)                       # no orphan photo
        raise _unavailable(error) from error

    return _public(item, with_details=False)


def update(email: str, entry_id: str, details: dict) -> dict:
    _get_item(email, entry_id)                    # 404 for someone else's entry

    changes = {
        "details": _pack(details),
        "updated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        **_summary(details),
    }
    names = {f"#{k}": k for k in changes}
    values = {f":{k}": v for k, v in changes.items()}
    expression = "SET " + ", ".join(f"#{k} = :{k}" for k in changes)

    try:
        result = get_history_table().update_item(
            Key={"user_email": email, "id": entry_id},
            UpdateExpression=expression,
            ExpressionAttributeNames=names,
            ExpressionAttributeValues=values,
            ReturnValues="ALL_NEW",
        )

    except (ClientError, BotoCoreError) as error:
        raise _unavailable(error) from error

    return _public(result["Attributes"], with_details=False)


def list_entries(email: str, limit: int = 100) -> list[dict]:
    items: list[dict] = []
    start = None

    try:
        while len(items) < limit:
            kwargs = {
                "KeyConditionExpression": "user_email = :e",
                "ExpressionAttributeValues": {":e": email},
                "ScanIndexForward": False,        # newest first
                "Limit": min(limit - len(items), 100),
                # the big ``details`` text is not needed for the list
                "ProjectionExpression": (
                    "id, created_at, updated_at, housing_type, problem_count, "
                    "top_severity, problems, assessment"
                ),
            }

            if start:
                kwargs["ExclusiveStartKey"] = start

            page = get_history_table().query(**kwargs)
            items += page.get("Items", [])
            start = page.get("LastEvaluatedKey")

            if not start:
                break

    except (ClientError, BotoCoreError) as error:
        raise _unavailable(error) from error

    return [_public(i, with_details=False) for i in items]


def get_entry(email: str, entry_id: str) -> dict:
    return _public(_get_item(email, entry_id), with_details=True)


def get_image(email: str, entry_id: str) -> tuple[bytes, str]:
    item = _get_item(email, entry_id)

    try:
        obj = get_s3().get_object(Bucket=bucket_name(), Key=item["image_key"])

        return obj["Body"].read(), item.get("image_type", "image/jpeg")

    except ClientError as error:
        if _code(error) in ("NoSuchKey", "404"):
            raise NotFound() from error

        raise _unavailable(error) from error

    except BotoCoreError as error:
        raise _unavailable(error) from error


def _delete_object(key: str) -> None:
    try:
        get_s3().delete_object(Bucket=bucket_name(), Key=key)

    except (ClientError, BotoCoreError) as error:
        log.warning("Could not delete %s: %s", key, error)


def delete(email: str, entry_id: str) -> None:
    item = _get_item(email, entry_id)

    try:
        get_history_table().delete_item(Key={"user_email": email, "id": entry_id})

    except (ClientError, BotoCoreError) as error:
        raise _unavailable(error) from error

    _delete_object(item["image_key"])
