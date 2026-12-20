"""Create the photo-history table and the S3 bucket (run once).

    cd backend
    python -m scripts.create_history_resources

Only needed when you do not use docker-compose (its LocalStack container
creates these itself), e.g. on real AWS. Safe to run again.
"""

import boto3
from botocore.exceptions import ClientError

from app.core.config import (
    AWS_REGION,
    DYNAMODB_ENDPOINT_URL,
    DYNAMODB_HISTORY_TABLE,
    S3_BUCKET,
    S3_ENDPOINT_URL,
)


def _keys(endpoint):
    return (
        {"aws_access_key_id": "test", "aws_secret_access_key": "test"}
        if endpoint
        else {}
    )


def create_table() -> None:
    client = boto3.client(
        "dynamodb", region_name=AWS_REGION,
        endpoint_url=DYNAMODB_ENDPOINT_URL, **_keys(DYNAMODB_ENDPOINT_URL),
    )

    try:
        client.create_table(
            TableName=DYNAMODB_HISTORY_TABLE,
            AttributeDefinitions=[
                {"AttributeName": "user_email", "AttributeType": "S"},
                {"AttributeName": "id", "AttributeType": "S"},
            ],
            KeySchema=[
                {"AttributeName": "user_email", "KeyType": "HASH"},
                {"AttributeName": "id", "KeyType": "RANGE"},
            ],
            BillingMode="PROVISIONED",
            ProvisionedThroughput={"ReadCapacityUnits": 5, "WriteCapacityUnits": 5},
        )

    except ClientError as error:
        if error.response["Error"]["Code"] == "ResourceInUseException":
            print(f"Table {DYNAMODB_HISTORY_TABLE!r} already exists.")
            return

        raise

    client.get_waiter("table_exists").wait(TableName=DYNAMODB_HISTORY_TABLE)
    print(f"Created table {DYNAMODB_HISTORY_TABLE!r}.")


def create_bucket() -> None:
    client = boto3.client(
        "s3", region_name=AWS_REGION,
        endpoint_url=S3_ENDPOINT_URL, **_keys(S3_ENDPOINT_URL),
    )

    try:
        client.head_bucket(Bucket=S3_BUCKET)
        print(f"Bucket {S3_BUCKET!r} already exists.")
        return

    except ClientError:
        pass

    kwargs = {}

    if AWS_REGION != "us-east-1":
        kwargs["CreateBucketConfiguration"] = {"LocationConstraint": AWS_REGION}

    client.create_bucket(Bucket=S3_BUCKET, **kwargs)
    client.put_public_access_block(
        Bucket=S3_BUCKET,
        PublicAccessBlockConfiguration={
            "BlockPublicAcls": True, "IgnorePublicAcls": True,
            "BlockPublicPolicy": True, "RestrictPublicBuckets": True,
        },
    )
    print(f"Created private bucket {S3_BUCKET!r}.")


if __name__ == "__main__":
    create_table()
    create_bucket()
