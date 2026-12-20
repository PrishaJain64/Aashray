"""Amazon DynamoDB connection for the users table.

Works against real AWS or a local emulator (LocalStack, DynamoDB Local):
set DYNAMODB_ENDPOINT_URL in .env to switch to the emulator.
"""

from functools import lru_cache

import boto3
from botocore.config import Config

from app.core.config import (
    AWS_REGION,
    DYNAMODB_ENDPOINT_URL,
    DYNAMODB_HISTORY_TABLE,
    DYNAMODB_USERS_TABLE,
)


def _credentials() -> dict:
    """Emulators accept any keys, but boto3 still insists on having some."""

    if DYNAMODB_ENDPOINT_URL:
        return {"aws_access_key_id": "test", "aws_secret_access_key": "test"}

    return {}


@lru_cache(maxsize=1)
def _resource():
    return boto3.resource(
        "dynamodb",
        region_name=AWS_REGION,
        endpoint_url=DYNAMODB_ENDPOINT_URL,
        config=Config(
            connect_timeout=3,
            read_timeout=5,
            retries={"max_attempts": 2, "mode": "standard"},
        ),
        **_credentials(),
    )


def get_users_table():
    """The users table. Created lazily so the app starts without AWS set up."""

    return _resource().Table(DYNAMODB_USERS_TABLE)


def get_history_table():
    """The photo-history table (partition key user_email, sort key id)."""

    return _resource().Table(DYNAMODB_HISTORY_TABLE)