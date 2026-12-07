
import os
from pathlib import Path

# Project directory
PROJECT_ROOT = Path(__file__).resolve().parents[2]

# Main storage directory
STORAGE_DIR = PROJECT_ROOT / "storage"

# Storage categories
FILES_DIR = STORAGE_DIR / "files"
PHOTOS_DIR = STORAGE_DIR / "photos"
VIDEOS_DIR = STORAGE_DIR / "videos"
NOTES_DIR = STORAGE_DIR / "notes"

# Storage limits
MAX_FILE_SIZE = 1 * 1024 * 1024 * 1024  # 1 GB
MAX_TOTAL_STORAGE = 10 * 1024 * 1024 * 1024  # 10 GB

# Upload processing
UPLOAD_CHUNK_SIZE = 1024 * 1024  # 1 MB

# Create storage directories if missing
for directory in (
    STORAGE_DIR,
    FILES_DIR,
    PHOTOS_DIR,
    VIDEOS_DIR,
    NOTES_DIR,
):
    directory.mkdir(parents=True, exist_ok=True)


def get_storage_usage() -> int:
    """Return the total size of regular files in project storage."""
    total = 0

    for root, directories, filenames in os.walk(STORAGE_DIR, followlinks=False):
        # Do not traverse symlinked directories.
        directories[:] = [
            name
            for name in directories
            if not (Path(root) / name).is_symlink()
        ]

        for filename in filenames:
            path = Path(root) / filename

            try:
                if path.is_file() and not path.is_symlink():
                    total += path.stat().st_size
            except OSError:
                continue

    return total


def get_storage_status() -> dict:
    """Return storage usage and remaining application quota."""
    used = get_storage_usage()
    remaining = max(0, MAX_TOTAL_STORAGE - used)

    return {
        "used_bytes": used,
        "total_bytes": MAX_TOTAL_STORAGE,
        "available_bytes": remaining,
        "usage_percent": round((used / MAX_TOTAL_STORAGE) * 100, 2),
    }
