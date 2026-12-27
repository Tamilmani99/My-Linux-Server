import json
import os
import shutil
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from app.files import require_files_auth, upload_lock
from app.storage import NOTES_DIR, MAX_TOTAL_STORAGE, get_storage_usage


router = APIRouter(prefix="/api/notes", tags=["notes"])

MAX_NOTE_SIZE = 1024 * 1024  # 1 MB per note


class NoteInput(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    content: str = Field(max_length=MAX_NOTE_SIZE)


def get_note_path(note_id: str):
    if len(note_id) != 32:
        raise HTTPException(status_code=400, detail="Invalid note ID")

    try:
        uuid.UUID(hex=note_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid note ID")

    path = NOTES_DIR / f"{note_id}.json"

    if path.parent.resolve() != NOTES_DIR.resolve() or path.is_symlink():
        raise HTTPException(status_code=400, detail="Invalid note path")

    return path


def read_note(path):
    try:
        with path.open("r", encoding="utf-8") as file:
            note = json.load(file)
        return note
    except (OSError, json.JSONDecodeError):
        raise HTTPException(status_code=500, detail="Unable to read note")


def serialize_note(title, content, created, updated):
    data = {
        "title": title,
        "content": content,
        "created": created,
        "updated": updated,
    }

    encoded = json.dumps(data, ensure_ascii=False).encode("utf-8")

    if len(encoded) > MAX_NOTE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="A note cannot exceed 1 MB.",
        )

    return encoded


@router.get("")
async def list_notes(request: Request):
    require_files_auth(request)

    notes = []

    for path in NOTES_DIR.iterdir():
        try:
            if path.is_symlink() or not path.is_file():
                continue

            if path.suffix != ".json":
                continue

            note = read_note(path)

            notes.append({
                "id": path.stem,
                "title": note.get("title", "Untitled"),
                "created": note.get("created", ""),
                "updated": note.get("updated", ""),
                "size_bytes": path.stat().st_size,
            })

        except (OSError, HTTPException):
            continue

    notes.sort(key=lambda item: item["updated"], reverse=True)

    return {"notes": notes}


@router.post("")
async def create_note(data: NoteInput, request: Request):
    require_files_auth(request)

    title = data.title.strip()

    if not title:
        raise HTTPException(status_code=400, detail="Note title cannot be empty.")

    now = datetime.now(timezone.utc).isoformat()
    encoded = serialize_note(title, data.content, now, now)

    note_id = uuid.uuid4().hex
    destination = get_note_path(note_id)
    temporary_path = NOTES_DIR / f".note-{uuid.uuid4().hex}.tmp"

    try:
        async with upload_lock:
            current_usage = get_storage_usage()

            if current_usage + len(encoded) > MAX_TOTAL_STORAGE:
                raise HTTPException(
                    status_code=413,
                    detail="The 10 GB server storage quota would be exceeded.",
                )

            if shutil.disk_usage(NOTES_DIR).free < len(encoded):
                raise HTTPException(
                    status_code=507,
                    detail="Not enough free disk space.",
                )

            with temporary_path.open("xb") as file:
                file.write(encoded)
                file.flush()
                os.fsync(file.fileno())

            os.link(temporary_path, destination)

        return {
            "created": True,
            "note": {
                "id": note_id,
                "title": title,
                "content": data.content,
                "created": now,
                "updated": now,
            },
        }

    finally:
        temporary_path.unlink(missing_ok=True)


@router.get("/{note_id}")
async def get_note(note_id: str, request: Request):
    require_files_auth(request)

    path = get_note_path(note_id)

    if not path.is_file() or path.is_symlink():
        raise HTTPException(status_code=404, detail="Note not found")

    note = read_note(path)

    return {
        "id": note_id,
        **note,
    }


@router.put("/{note_id}")
async def update_note(note_id: str, data: NoteInput, request: Request):
    require_files_auth(request)

    title = data.title.strip()

    if not title:
        raise HTTPException(status_code=400, detail="Note title cannot be empty.")

    path = get_note_path(note_id)

    async with upload_lock:
        if not path.is_file() or path.is_symlink():
            raise HTTPException(status_code=404, detail="Note not found")

        existing = read_note(path)
        old_size = path.stat().st_size

        now = datetime.now(timezone.utc).isoformat()

        encoded = serialize_note(
            title,
            data.content,
            existing.get("created", now),
            now,
        )

        current_usage = get_storage_usage()
        new_usage = current_usage - old_size + len(encoded)
        growth = max(0, len(encoded) - old_size)

        if new_usage > MAX_TOTAL_STORAGE:
            raise HTTPException(
                status_code=413,
                detail="The 10 GB server storage quota would be exceeded.",
            )

        if shutil.disk_usage(NOTES_DIR).free < growth:
            raise HTTPException(
                status_code=507,
                detail="Not enough free disk space.",
            )

        temporary_path = NOTES_DIR / f".note-{uuid.uuid4().hex}.tmp"

        try:
            with temporary_path.open("xb") as file:
                file.write(encoded)
                file.flush()
                os.fsync(file.fileno())

            os.replace(temporary_path, path)

        finally:
            temporary_path.unlink(missing_ok=True)

    return {
        "updated": True,
        "note": {
            "id": note_id,
            "title": title,
            "content": data.content,
            "created": existing.get("created", now),
            "updated": now,
        },
    }


@router.delete("/{note_id}")
async def delete_note(note_id: str, request: Request):
    require_files_auth(request)

    path = get_note_path(note_id)

    async with upload_lock:
        if not path.is_file() or path.is_symlink():
            raise HTTPException(status_code=404, detail="Note not found")

        path.unlink()

    return {
        "deleted": True,
        "id": note_id,
    }