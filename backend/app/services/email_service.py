"""Sending email over SMTP (used for password reset links)."""

import logging
import smtplib
import ssl
from email.message import EmailMessage

from app.core import config

log = logging.getLogger("aashray.email")


def send_email(to: str, subject: str, body: str) -> bool:
    """Send a plain-text email. Returns False when SMTP is not configured.

    With no SMTP_HOST the message is written to the server log so the app can
    be developed without a mail account.
    """

    if not config.SMTP_HOST:
        log.warning(
            "SMTP is not configured, so no email was sent.\n"
            "To: %s\nSubject: %s\n\n%s", to, subject, body
        )
        return False

    message = EmailMessage()
    message["From"] = config.MAIL_FROM or config.SMTP_USER
    message["To"] = to
    message["Subject"] = subject
    message.set_content(body)

    context = ssl.create_default_context()

    if config.SMTP_PORT == 465:
        server = smtplib.SMTP_SSL(
            config.SMTP_HOST, config.SMTP_PORT, timeout=10, context=context
        )
    else:
        server = smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=10)

    with server:
        if config.SMTP_PORT != 465:
            server.starttls(context=context)

        if config.SMTP_USER and config.SMTP_PASSWORD:
            server.login(config.SMTP_USER, config.SMTP_PASSWORD)

        server.send_message(message)

    return True