"""Amazon S3 connection for the stored photographs.

Works against real AWS or LocalStack: set S3_ENDPOINT_URL (or
DYNAMODB_ENDPOINT_URL, which it falls back to) in .env to use the emulator.
"""

from functools import lru_cache

import boto3
from botocore.config import Config

from app.core.config import AWS_REGION, S3_BUCKET, S3_ENDPOINT_URL


@lru_cache(maxsize=1)
def get_s3():
    keys = (
        {"aws_access_key_id": "test", "aws_secret_access_key": "test"}
        if S3_ENDPOINT_URL
        else {}
    )

    return boto3.client(
        "s3",
        region_name=AWS_REGION,
        endpoint_url=S3_ENDPOINT_URL,
        config=Config(
            connect_timeout=3,
            read_timeout=10,
            retries={"max_attempts": 2, "mode": "standard"},
            # LocalStack is reached as localhost:4566, not bucket.localhost.
            s3={"addressing_style": "path"} if S3_ENDPOINT_URL else {},
        ),
        **keys,
    )


def bucket_name() -> str:
    return S3_BUCKET
