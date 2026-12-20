"""Accounts: register / login / Google / forgot + reset / logout / me.

DynamoDB, Google and SMTP are replaced by fakes, so no AWS account, Google
client or mail server is needed.
"""

import re
import time

import pytest
from botocore.exceptions import ClientError
from fastapi.testclient import TestClient

from app.core import config
from app.main import app
from app.services import auth_service, email_service


def _client_error(code, op):
    return ClientError({"Error": {"Code": code, "Message": "x"}}, op)


class FakeTable:
    """Just enough of a boto3 DynamoDB Table for the auth service."""

    def __init__(self):
        self.items = {}

    def _check(self, key, condition, values):
        item = self.items.get(key)
        if not condition:
            return
        if "attribute_not_exists" in condition:
            ok = item is None
        elif "attribute_exists" in condition:
            ok = item is not None
        else:                                           # "reset_hash = :h"
            ok = item is not None and item.get("reset_hash") == values[":h"]
        if not ok:
            raise _client_error("ConditionalCheckFailedException", "write")

    def put_item(self, Item, ConditionExpression=None, ExpressionAttributeNames=None):
        self._check(Item["email"], ConditionExpression, {})
        self.items[Item["email"]] = dict(Item)

    def get_item(self, Key):
        item = self.items.get(Key["email"])
        return {"Item": dict(item)} if item else {}

    def update_item(self, Key, UpdateExpression, ConditionExpression=None,
                    ExpressionAttributeNames=None, ExpressionAttributeValues=None):
        values = ExpressionAttributeValues or {}
        self._check(Key["email"], ConditionExpression, values)
        item = self.items[Key["email"]]
        sets, _, removes = UpdateExpression.partition("REMOVE")
        for part in sets.replace("SET", "").split(","):
            if "=" in part:
                name, token = (x.strip() for x in part.split("="))
                item[name] = values[token]
        for name in filter(None, (x.strip() for x in removes.split(","))):
            item.pop(name, None)


class BrokenTable:
    def _boom(self, **_):
        raise _client_error("ResourceNotFoundException", "op")

    put_item = get_item = update_item = _boom


@pytest.fixture()
def table(monkeypatch):
    fake = FakeTable()
    monkeypatch.setattr(auth_service, "get_users_table", lambda: fake)
    monkeypatch.setattr(config, "JWT_SECRET", "test-secret-test-secret-test-secret-123")
    monkeypatch.setattr(config, "GOOGLE_CLIENT_ID", "client-id.apps.googleusercontent.com")
    auth_service._fails.clear()
    return fake


@pytest.fixture()
def mails(monkeypatch):
    sent = []
    monkeypatch.setattr(email_service, "send_email", lambda to, subject, body: sent.append((to, subject, body)) or True)
    return sent


@pytest.fixture()
def client(table, mails):
    return TestClient(app)


NEW = {"name": "Asha Devi", "email": "asha@example.com", "password": "correct horse"}
LOGIN = {"email": NEW["email"], "password": NEW["password"]}


# ------------------------------------------------------------ register / login
def test_register_logs_you_in_and_hides_the_password(client, table):
    r = client.post("/api/auth/register", json=NEW)
    assert r.status_code == 201
    assert r.json()["user"] == {"name": "Asha Devi", "email": "asha@example.com"}

    cookie = r.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie

    stored = table.items["asha@example.com"]
    assert stored["password_hash"].startswith("scrypt$")
    assert NEW["password"] not in str(stored)

    assert client.get("/api/auth/me").json()["user"]["name"] == "Asha Devi"


def test_email_is_case_insensitive_and_unique(client):
    assert client.post("/api/auth/register", json={**NEW, "email": "  Asha@Example.COM "}).status_code == 201
    assert client.post("/api/auth/register", json={**NEW, "name": "Other"}).status_code == 409
    client.post("/api/auth/logout")
    assert client.post("/api/auth/login", json={**LOGIN, "email": "ASHA@example.com"}).status_code == 200


@pytest.mark.parametrize("bad", [
    {"password": "short"},
    {"email": "not-an-email"},
    {"email": "a@b"},
    {"name": "   "},
])
def test_register_validation(client, bad):
    assert client.post("/api/auth/register", json={**NEW, **bad}).status_code == 422


def test_login_logout_and_me(client):
    client.post("/api/auth/register", json=NEW)
    client.post("/api/auth/logout")
    assert client.get("/api/auth/me").json() == {"user": None}

    assert client.post("/api/auth/login", json=LOGIN).status_code == 200
    assert client.get("/api/auth/me").json()["user"]["email"] == NEW["email"]

    client.post("/api/auth/logout")
    assert client.get("/api/auth/me").json() == {"user": None}


def test_wrong_password_and_unknown_email_look_the_same(client):
    client.post("/api/auth/register", json=NEW)
    wrong = client.post("/api/auth/login", json={**LOGIN, "password": "nope nope"})
    unknown = client.post("/api/auth/login", json={"email": "who@example.com", "password": "nope nope"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()


def test_repeated_failures_are_rate_limited(client):
    client.post("/api/auth/register", json=NEW)
    codes = [client.post("/api/auth/login", json={**LOGIN, "password": f"guess {i}"}).status_code for i in range(7)]
    assert codes[:5] == [401] * 5
    assert codes[5:] == [429, 429]
    assert client.post("/api/auth/login", json=LOGIN).status_code == 429   # even the right one


def test_forged_or_expired_tokens_are_ignored(client, monkeypatch):
    client.cookies.set(config.AUTH_COOKIE_NAME, "not.a.token")
    assert client.get("/api/auth/me").json() == {"user": None}

    monkeypatch.setattr(config, "JWT_EXPIRE_DAYS", -1)
    client.cookies.set(config.AUTH_COOKIE_NAME, auth_service.make_token({"name": "A", "email": "a@b.co"}))
    assert client.get("/api/auth/me").json() == {"user": None}


# ---------------------------------------------------------------------- Google
def fake_google(monkeypatch, **claims):
    data = {"email": "gita@example.com", "email_verified": True, "name": "Gita Rani", **claims}
    monkeypatch.setattr(auth_service, "_verify_google", lambda credential: data)


def test_google_creates_then_reuses_an_account(client, table, monkeypatch):
    fake_google(monkeypatch)
    r = client.post("/api/auth/google", json={"credential": "x" * 40})
    assert r.status_code == 200
    assert r.json()["user"] == {"name": "Gita Rani", "email": "gita@example.com"}
    assert "password_hash" not in table.items["gita@example.com"]
    assert client.get("/api/auth/me").json()["user"]["name"] == "Gita Rani"

    client.post("/api/auth/logout")
    assert client.post("/api/auth/google", json={"credential": "x" * 40}).status_code == 200
    assert len(table.items) == 1


def test_google_signs_into_the_existing_password_account(client, table, monkeypatch):
    client.post("/api/auth/register", json=NEW)
    client.post("/api/auth/logout")
    fake_google(monkeypatch, email=NEW["email"], name="Different Name")
    r = client.post("/api/auth/google", json={"credential": "x" * 40})
    assert r.json()["user"]["name"] == "Asha Devi"           # keeps the existing profile


def test_google_only_account_cannot_use_the_password_form(client, monkeypatch):
    fake_google(monkeypatch)
    client.post("/api/auth/google", json={"credential": "x" * 40})
    client.post("/api/auth/logout")
    assert client.post("/api/auth/login", json={"email": "gita@example.com", "password": "anything1"}).status_code == 401


def test_google_rejects_unverified_email_and_bad_tokens(client, monkeypatch):
    fake_google(monkeypatch, email_verified=False)
    assert client.post("/api/auth/google", json={"credential": "x" * 40}).status_code == 401

    def boom(_):
        raise ValueError("Wrong recipient")
    monkeypatch.setattr(auth_service, "_verify_google", boom)
    assert client.post("/api/auth/google", json={"credential": "x" * 40}).status_code == 401


def test_config_exposes_only_the_public_client_id(client):
    assert client.get("/api/auth/config").json() == {"google_client_id": "client-id.apps.googleusercontent.com"}


def test_google_disabled_without_client_id(client, monkeypatch):
    monkeypatch.setattr(config, "GOOGLE_CLIENT_ID", None)
    assert client.get("/api/auth/config").json() == {"google_client_id": None}
    assert client.post("/api/auth/google", json={"credential": "x" * 40}).status_code == 503


# ------------------------------------------------------------- forgot / reset
def reset_link(mails):
    return re.search(r"reset=([^&\s]+)&email=([^\s]+)", mails[-1][2]).groups()


def test_forgot_password_emails_a_one_time_link(client, table, mails):
    client.post("/api/auth/register", json=NEW)
    client.post("/api/auth/logout")

    r = client.post("/api/auth/forgot-password", json={"email": NEW["email"]})
    assert r.status_code == 200 and r.json() == {"success": True}
    assert len(mails) == 1 and mails[0][0] == NEW["email"]

    token, email = reset_link(mails)
    assert token not in str(table.items)                      # only a hash is stored

    r = client.post("/api/auth/reset-password", json={"email": email.replace("%40", "@"), "token": token, "password": "brand new pass"})
    assert r.status_code == 200
    assert client.get("/api/auth/me").json()["user"]["email"] == NEW["email"]

    client.post("/api/auth/logout")
    assert client.post("/api/auth/login", json=LOGIN).status_code == 401
    assert client.post("/api/auth/login", json={**LOGIN, "password": "brand new pass"}).status_code == 200

    # the link works once
    r = client.post("/api/auth/reset-password", json={"email": NEW["email"], "token": token, "password": "another pass 1"})
    assert r.status_code == 400


def test_forgot_password_gives_nothing_away(client, mails):
    client.post("/api/auth/register", json=NEW)
    known = client.post("/api/auth/forgot-password", json={"email": NEW["email"]})
    unknown = client.post("/api/auth/forgot-password", json={"email": "nobody@example.com"})
    assert known.status_code == unknown.status_code == 200
    assert known.json() == unknown.json()
    assert len(mails) == 1                                    # only the real account got mail


def test_reset_rejects_wrong_and_expired_tokens(client, table, mails, monkeypatch):
    client.post("/api/auth/register", json=NEW)
    client.post("/api/auth/forgot-password", json={"email": NEW["email"]})
    token, _ = reset_link(mails)

    bad = client.post("/api/auth/reset-password", json={"email": NEW["email"], "token": "x" * 43, "password": "brand new pass"})
    assert bad.status_code == 400

    table.items[NEW["email"]]["reset_expires"] = int(time.time()) - 1
    expired = client.post("/api/auth/reset-password", json={"email": NEW["email"], "token": token, "password": "brand new pass"})
    assert expired.status_code == 400


def test_forgot_password_is_rate_limited(client):
    codes = [client.post("/api/auth/forgot-password", json={"email": "a@example.com"}).status_code for _ in range(7)]
    assert codes[:5] == [200] * 5 and codes[5:] == [429, 429]


def test_email_service_logs_the_message_without_smtp(monkeypatch, caplog):
    monkeypatch.setattr(config, "SMTP_HOST", None)
    with caplog.at_level("WARNING"):
        assert email_service.send_email("a@example.com", "Subject", "Link: http://x") is False
    assert "http://x" in caplog.text


# ------------------------------------------------------------ failures in AWS
def test_aws_problem_is_a_503_without_details(monkeypatch):
    monkeypatch.setattr(auth_service, "get_users_table", lambda: BrokenTable())
    monkeypatch.setattr(config, "JWT_SECRET", "x" * 40)
    r = TestClient(app).post("/api/auth/register", json=NEW)
    assert r.status_code == 503
    assert "ResourceNotFound" not in r.text


def test_missing_jwt_secret_is_a_503_and_creates_nothing(table, monkeypatch):
    monkeypatch.setattr(config, "JWT_SECRET", None)
    assert TestClient(app).post("/api/auth/register", json=NEW).status_code == 503
    assert table.items == {}


def test_login_page_is_served():
    r = TestClient(app).get("/login")
    assert r.status_code == 200
    assert "Aashray" in r.text and "/static/js/login.js" in r.text