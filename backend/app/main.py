import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.middleware.sessions import SessionMiddleware

from app.auth import verify_password
from app.auth import hash_password
from app.files import router as files_router
from app.media import router as media_router
from app.notes import router as notes_router

PROJECT_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(PROJECT_ROOT / ".env")


app = FastAPI(title="My Linux Server")

app.include_router(files_router)
app.include_router(media_router)
app.include_router(notes_router)

app.add_middleware(
    SessionMiddleware,
    secret_key=os.getenv("SESSION_SECRET", ""),
    session_cookie="my_linux_server_session",
    max_age=60 * 60 * 8,
    same_site="lax",
    https_only=False,
)


def require_authentication(request: Request):
    if not request.session.get("authenticated"):
        return JSONResponse(
            status_code=401,
            content={"detail": "Authentication required"},
        )

    return None


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.post("/api/login")
async def login(request: Request):
    data = await request.json()

    username = data.get("username", "")
    password = data.get("password", "")

    configured_username = os.getenv("AUTH_USERNAME", "")
    configured_password_hash = os.getenv("AUTH_PASSWORD_HASH", "")

    if (
        username != configured_username
        or not verify_password(password, configured_password_hash)
    ):
        return JSONResponse(
            status_code=401,
            content={"detail": "Invalid username or password"},
        )

    request.session["authenticated"] = True
    request.session["username"] = username

    return {
        "authenticated": True,
        "username": username,
    }


@app.post("/api/logout")
async def logout(request: Request):
    request.session.clear()

    return {"authenticated": False}


@app.get("/api/auth/status")
async def auth_status(request: Request):
    authenticated = bool(request.session.get("authenticated"))

    return {
        "authenticated": authenticated,
        "username": request.session.get("username", ""),
    }


@app.get("/api/server")
async def server_info(request: Request):
    auth_error = require_authentication(request)

    if auth_error:
        return auth_error

    return {
        "name": "My Linux Server",
        "status": "online",
    }