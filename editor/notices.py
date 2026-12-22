import json
import os
import sys
from urllib.request import Request, urlopen


def tell_owner(changes, author, message):
    """Emails the owner about an edit that waits, if there is a key to send emails."""
    if "RESEND_API_KEY" not in os.environ:
        return
    try:
        send(describe(changes, author, message))
    except OSError as error:  # the edit is already saved, and the owner sees it in the editor
        print(f"The owner was not told about an edit: {error}", file=sys.stderr)


def describe(changes, author, message):
    lines = [f"{author or 'Someone'} sent an edit that waits for you:", ""]
    lines += [f"{item}: {json.dumps(value, ensure_ascii=False)}" for item, value in changes.items()]
    if message:
        lines += ["", "Message:", message]
    editor = os.environ.get("VERCEL_PROJECT_PRODUCTION_URL", "localhost:8000")
    return "\n".join([*lines, "", f"https://{editor}"])


def send(text):
    email = {
        # works without a domain, but only delivers to the address of the Resend account
        "from": "README editor <onboarding@resend.dev>",
        "to": os.environ["OWNER_EMAIL"],
        "subject": "An edit waits for your approval",
        "text": text,
    }
    headers = {
        "Authorization": f"Bearer {os.environ['RESEND_API_KEY']}",
        "Content-Type": "application/json",
        "User-Agent": "readme-editor",  # Resend refuses the one from urllib
    }
    urlopen(
        Request("https://api.resend.com/emails", json.dumps(email).encode(), headers), timeout=5
    ).close()
