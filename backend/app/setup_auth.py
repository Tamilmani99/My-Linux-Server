import getpass
import os
import secrets
from pathlib import Path

from app.auth import hash_password


PROJECT_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = PROJECT_ROOT / ".env"


def load_env():
    values = {}

    if ENV_FILE.exists():
        for line in ENV_FILE.read_text().splitlines():
            line = line.strip()

            if not line or line.startswith("#") or "=" not in line:
                continue

            key, value = line.split("=", 1)
            values[key] = value

    return values


def save_env(values):
    lines = [
        f"{key}={value}"
        for key, value in values.items()
    ]

    ENV_FILE.write_text("\n".join(lines) + "\n")


def main():
    print()
    print("My Linux Server")
    print("Authentication setup")
    print("--------------------")
    print()

    username = input("Enter username: ").strip()

    if not username:
        raise SystemExit("Username cannot be empty.")

    password = getpass.getpass("Enter password: ")
    confirmation = getpass.getpass("Confirm password: ")

    if not password:
        raise SystemExit("Password cannot be empty.")

    if password != confirmation:
        raise SystemExit("Passwords do not match.")

    values = load_env()

    values["AUTH_USERNAME"] = username
    values["AUTH_PASSWORD_HASH"] = hash_password(password)

    if not values.get("SESSION_SECRET"):
        values["SESSION_SECRET"] = secrets.token_hex(32)

    save_env(values)

    print()
    print("Authentication credentials configured successfully.")
    print(f"Username: {username}")
    print("Password: configured securely")
    print()


if __name__ == "__main__":
    main()