
import asyncio
import os
import re
import shutil
import uuid
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse

from app.storage import (
    FILES_DIR,
    MAX_FILE_SIZE,
    MAX_TOTAL_STORAGE,
    UPLOAD_CHUNK_SIZE,
    get_storage_status,
    get_storage_usage,
)

router = APIRouter(prefix="/api", tags=["files"])

# Only one upload at a time, so simultaneous uploads cannot exceed the quota.
upload_lock = asyncio.Lock()

# Allow simple filenames; reject paths, hidden files, and control characters.
FILENAME_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._ -]{0,119}$")


def validate_filename(filename: str) -> str:
    if (
        not filename
        or not FILENAME_PATTERN.fullmatch(filename)
        or filename in {".", ".."}
        or filename.startswith(".")
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid filename. Use letters, numbers, spaces, dots, hyphens or underscores.",
        )

    return filename


def get_safe_file_path(filename: str) -> Path:
    filename = validate_filename(filename)
    path = FILES_DIR / filename

    # Do not allow symlinks or paths outside the files directory.
    if path.parent.resolve() != FILES_DIR.resolve() or path.is_symlink():
        raise HTTPException(status_code=400, detail="Invalid file path")

    return path


def require_files_auth(request: Request):
    if not request.session.get("authenticated"):
        raise HTTPException(
            status_code=401,
            detail="Authentication required",
        )


@router.get("/storage")
async def storage_status(request: Request):
    require_files_auth(request)

    status = get_storage_status()
    status["disk_free_bytes"] = shutil.disk_usage(FILES_DIR).free

    return status


@router.get("/files")
async def list_files(request: Request):
    require_files_auth(request)

    items = []

    for path in FILES_DIR.iterdir():
        try:
            if path.is_symlink() or not path.is_file():
                continue

            stat = path.stat()

            items.append({
                "filename": path.name,
                "size_bytes": stat.st_size,
                "modified": stat.st_mtime,
            })
        except OSError:
            continue

    items.sort(key=lambda item: item["modified"], reverse=True)

    return {"files": items}


@router.post("/files/upload")
async def upload_file(
    request: Request,
    file: UploadFile = File(...),
):
    require_files_auth(request)

    filename = validate_filename(file.filename or "")
    destination = get_safe_file_path(filename)

    temporary_path = FILES_DIR / f".upload-{uuid.uuid4().hex}.tmp"
    written = 0

    try:
        async with upload_lock:
            if destination.exists() or destination.is_symlink():
                raise HTTPException(
                    status_code=409,
                    detail="A file with this name already exists.",
                )

            current_usage = get_storage_usage()

            if current_usage >= MAX_TOTAL_STORAGE:
                raise HTTPException(
                    status_code=413,
                    detail="The server storage limit has been reached.",
                )

            disk_free = shutil.disk_usage(FILES_DIR).free

            if disk_free <= 0:
                raise HTTPException(
                    status_code=507,
                    detail="The server has insufficient free disk space.",
                )

            with temporary_path.open("xb") as output:
                while True:
                    chunk = await file.read(UPLOAD_CHUNK_SIZE)

                    if not chunk:
                        break

                    next_file_size = written + len(chunk)

                    if next_file_size > MAX_FILE_SIZE:
                        raise HTTPException(
                            status_code=413,
                            detail="Individual file limit is 1 GB.",
                        )

                    if current_usage + next_file_size > MAX_TOTAL_STORAGE:
                        raise HTTPException(
                            status_code=413,
                            detail="The 10 GB server storage quota would be exceeded.",
                        )

                    if next_file_size > disk_free:
                        raise HTTPException(
                            status_code=507,
                            detail="Not enough free disk space for this upload.",
                        )

                    output.write(chunk)
                    written = next_file_size

                output.flush()
                os.fsync(output.fileno())

            # Publish the completed upload without overwriting another file.
            try:
                os.link(temporary_path, destination)
            except FileExistsError:
                raise HTTPException(
                    status_code=409,
                    detail="A file with this name already exists.",
                )

        return {
            "uploaded": True,
            "filename": filename,
            "size_bytes": written,
        }

    finally:
        temporary_path.unlink(missing_ok=True)
        await file.close()


@router.get("/files/{filename}")
async def download_file(filename: str, request: Request):
    require_files_auth(request)

    path = get_safe_file_path(filename)

    if not path.is_file() or path.is_symlink():
        raise HTTPException(status_code=404, detail="File not found")

    return FileResponse(
        path=path,
        filename=path.name,
        media_type="application/octet-stream",
    )


@router.delete("/files/{filename}")
async def delete_file(filename: str, request: Request):
    require_files_auth(request)

    path = get_safe_file_path(filename)

    if not path.is_file() or path.is_symlink():
        raise HTTPException(status_code=404, detail="File not found")

    path.unlink()

    return {
        "deleted": True,
        "filename": filename,
    }
