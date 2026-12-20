"""Create the DynamoDB users table (run once).

    cd backend
    python -m scripts.create_users_table

Uses provisioned capacity of 5 read + 5 write units, well inside the
"Always Free" allowance of 25 + 25 (on-demand tables get no free allowance).
There are deliberately no secondary indexes, backups or auto scaling: those
can add cost or use up the free units.
"""

import boto3
from botocore.exceptions import ClientError

from app.core.config import (
    AWS_REGION,
    DYNAMODB_ENDPOINT_URL,
    DYNAMODB_USERS_TABLE,
)


def main() -> None:
    # Local emulators accept any keys; real AWS uses the keys from your env.
    local_keys = (
        {"aws_access_key_id": "test", "aws_secret_access_key": "test"}
        if DYNAMODB_ENDPOINT_URL
        else {}
    )

    client = boto3.client(
        "dynamodb",
        region_name=AWS_REGION,
        endpoint_url=DYNAMODB_ENDPOINT_URL,
        **local_keys,
    )

    try:
        client.create_table(
            TableName=DYNAMODB_USERS_TABLE,
            AttributeDefinitions=[{"AttributeName": "email", "AttributeType": "S"}],
            KeySchema=[{"AttributeName": "email", "KeyType": "HASH"}],
            BillingMode="PROVISIONED",
            ProvisionedThroughput={"ReadCapacityUnits": 5, "WriteCapacityUnits": 5},
        )

    except ClientError as error:
        if error.response["Error"]["Code"] == "ResourceInUseException":
            print(f"Table {DYNAMODB_USERS_TABLE!r} already exists in {AWS_REGION}.")
            return

        raise

    client.get_waiter("table_exists").wait(TableName=DYNAMODB_USERS_TABLE)
    print(f"Created table {DYNAMODB_USERS_TABLE!r} in {AWS_REGION}.")


if __name__ == "__main__":
    main()