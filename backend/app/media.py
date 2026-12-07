import os
import shutil
import uuid
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse

from app.files import (
    require_files_auth,
    upload_lock,
    validate_filename,
)
from app.storage import (
    PHOTOS_DIR,
    VIDEOS_DIR,
    MAX_FILE_SIZE,
    MAX_TOTAL_STORAGE,
    UPLOAD_CHUNK_SIZE,
    get_storage_usage,
)

router = APIRouter(prefix="/api", tags=["media"])

PHOTO_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp"}
VIDEO_EXTENSIONS = {".mp4", ".webm"}

PHOTO_TYPES = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".gif": "image/gif",
    ".webp": "image/webp",
}

VIDEO_TYPES = {
    ".mp4": "video/mp4",
    ".webm": "video/webm",
}


def get_safe_media_path(filename: str, directory: Path) -> Path:
    filename = validate_filename(filename)
    path = directory / filename

    if path.parent.resolve() != directory.resolve() or path.is_symlink():
        raise HTTPException(status_code=400, detail="Invalid file path")

    return path


def list_media(directory: Path) -> list:
    items = []

    for path in directory.iterdir():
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
    return items


async def upload_media(
    file: UploadFile,
    directory: Path,
    allowed_extensions: set,
    media_label: str,
):
    filename = validate_filename(file.filename or "")
    extension = Path(filename).suffix.lower()

    if extension not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported {media_label} format.",
        )

    destination = get_safe_media_path(filename, directory)
    temporary_path = directory / f".upload-{uuid.uuid4().hex}.tmp"
    written = 0

    try:
        async with upload_lock:
            if destination.exists() or destination.is_symlink():
                raise HTTPException(
                    status_code=409,
                    detail=f"A {media_label} with this name already exists.",
                )

            current_usage = get_storage_usage()

            if current_usage >= MAX_TOTAL_STORAGE:
                raise HTTPException(
                    status_code=413,
                    detail="The server storage limit has been reached.",
                )

            disk_free = shutil.disk_usage(directory).free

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

            try:
                os.link(temporary_path, destination)
            except FileExistsError:
                raise HTTPException(
                    status_code=409,
                    detail=f"A {media_label} with this name already exists.",
                )

        return {
            "uploaded": True,
            "filename": filename,
            "size_bytes": written,
        }

    finally:
        temporary_path.unlink(missing_ok=True)
        await file.close()


@router.get("/photos")
async def list_photos(request: Request):
    require_files_auth(request)
    return {"photos": list_media(PHOTOS_DIR)}


@router.post("/photos/upload")
async def upload_photo(request: Request, file: UploadFile = File(...)):
    require_files_auth(request)

    return await upload_media(
        file,
        PHOTOS_DIR,
        PHOTO_EXTENSIONS,
        "photo",
    )


@router.get("/photos/{filename}")
async def view_photo(filename: str, request: Request):
    require_files_auth(request)

    path = get_safe_media_path(filename, PHOTOS_DIR)

    if not path.is_file() or path.is_symlink():
        raise HTTPException(status_code=404, detail="Photo not found")

    media_type = PHOTO_TYPES[path.suffix.lower()]

    return FileResponse(
        path=path,
        media_type=media_type,
        content_disposition_type="inline",
    )


@router.delete("/photos/{filename}")
async def delete_photo(filename: str, request: Request):
    require_files_auth(request)

    path = get_safe_media_path(filename, PHOTOS_DIR)

    if not path.is_file() or path.is_symlink():
        raise HTTPException(status_code=404, detail="Photo not found")

    path.unlink()

    return {"deleted": True, "filename": filename}


@router.get("/videos")
async def list_videos(request: Request):
    require_files_auth(request)
    return {"videos": list_media(VIDEOS_DIR)}


@router.post("/videos/upload")
async def upload_video(request: Request, file: UploadFile = File(...)):
    require_files_auth(request)

    return await upload_media(
        file,
        VIDEOS_DIR,
        VIDEO_EXTENSIONS,
        "video",
    )


@router.get("/videos/{filename}")
async def play_video(filename: str, request: Request):
    require_files_auth(request)

    path = get_safe_media_path(filename, VIDEOS_DIR)

    if not path.is_file() or path.is_symlink():
        raise HTTPException(status_code=404, detail="Video not found")

    media_type = VIDEO_TYPES[path.suffix.lower()]

    return FileResponse(
        path=path,
        media_type=media_type,
        content_disposition_type="inline",
    )


@router.delete("/videos/{filename}")
async def delete_video(filename: str, request: Request):
    require_files_auth(request)

    path = get_safe_media_path(filename, VIDEOS_DIR)

    if not path.is_file() or path.is_symlink():
        raise HTTPException(status_code=404, detail="Video not found")

    path.unlink()

    return {"deleted": True, "filename": filename}
