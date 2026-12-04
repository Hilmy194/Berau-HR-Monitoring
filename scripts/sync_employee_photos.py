#!/usr/bin/env python3
"""Incrementally sync employee photos from a Google Drive folder into Harmoni.

Expected filename format in Google Drive: ``<NAMA>_<NIK>.<ext>``
(e.g., ``Zevie Tresna Evrizal_01009319.jpg``).

Each image is downloaded into memory, resized/compressed (max 400x400 JPEG),
and saved to ``public/uploads/employee-photos/<NIK>.jpg`` (or ``EMPLOYEE_PHOTO_DIR``).
Sync state (``modifiedTime`` + ``md5Checksum``) is stored in ``.sync-state.json``
so subsequent runs only download new or updated files.
"""

from __future__ import annotations

import argparse
import base64
import io
import json
import os
import re
import sys
from pathlib import Path
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

try:
    from google.oauth2 import service_account
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaIoBaseDownload
    from PIL import Image, ImageOps
except ImportError as error:
    raise SystemExit(
        "Missing dependency. Install scripts/requirements-bigquery-sync.txt "
        "(google-api-python-client, Pillow) in the Python environment."
    ) from error

try:
    import psycopg
except ImportError:
    psycopg = None  # Optional: DB Profile.photoUrl update is skipped if psycopg is absent


DEFAULT_FOLDER_ID = "1fsJfhLop-BHfTHLvY0B-qMhRMt0QGQyR"
NIK_FROM_FILENAME = re.compile(r"_(\d{4,12})\.(?:jpe?g|png|webp|bmp)$", re.IGNORECASE)
DRIVE_SCOPES = ["https://www.googleapis.com/auth/drive.readonly"]


def load_dotenv(path: Path) -> None:
    if not path.is_file():
        return
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
            value = value[1:-1]
        os.environ.setdefault(key, value)


def build_drive_client(project_root: Path):
    cred_path = (
        os.environ.get("GDRIVE_CREDENTIALS_PATH")
        or os.environ.get("BIGQUERY_CREDENTIALS_PATH")
        or os.environ.get("GOOGLE_APPLICATION_CREDENTIALS")
    )
    cred_json = os.environ.get("GDRIVE_CREDENTIALS_JSON") or os.environ.get("BIGQUERY_CREDENTIALS_JSON")
    api_key = os.environ.get("GDRIVE_API_KEY")

    if cred_path:
        resolved = Path(cred_path)
        if not resolved.is_absolute():
            resolved = project_root / resolved
        if resolved.is_file():
            creds = service_account.Credentials.from_service_account_file(str(resolved), scopes=DRIVE_SCOPES)
            return build("drive", "v3", credentials=creds, cache_discovery=False)

    if cred_json:
        raw = cred_json.strip()
        if not raw.startswith("{"):
            raw = base64.b64decode(raw).decode("utf-8")
        info = json.loads(raw)
        creds = service_account.Credentials.from_service_account_info(info, scopes=DRIVE_SCOPES)
        return build("drive", "v3", credentials=creds, cache_discovery=False)

    if api_key:
        return build("drive", "v3", developerKey=api_key, cache_discovery=False)

    raise SystemExit(
        "No Google Drive credentials found. Set GDRIVE_CREDENTIALS_PATH / "
        "GOOGLE_APPLICATION_CREDENTIALS / BIGQUERY_CREDENTIALS_JSON / GDRIVE_API_KEY in .env."
    )


def clean_pg_uri(uri: str) -> str:
    parts = urlsplit(uri)
    filtered = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True) if k.lower() != "schema"]
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(filtered), parts.fragment))


def compress_image_bytes(raw_bytes: bytes, max_size: int = 400, quality: int = 80) -> bytes:
    with Image.open(io.BytesIO(raw_bytes)) as img:
        img = ImageOps.exif_transpose(img)
        if img.mode in ("RGBA", "LA", "P"):
            background = Image.new("RGB", img.size, (255, 255, 255))
            if img.mode == "P":
                img = img.convert("RGBA")
            background.paste(img, mask=img.split()[-1] if "A" in img.mode else None)
            img = background
        elif img.mode != "RGB":
            img = img.convert("RGB")

        img.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
        out = io.BytesIO()
        img.save(out, format="JPEG", quality=quality, optimize=True, progressive=True)
        return out.getvalue()


def list_drive_images(drive: Any, folder_id: str) -> list[dict[str, Any]]:
    files: list[dict[str, Any]] = []
    page_token: str | None = None
    query = f"'{folder_id}' in parents and trashed = false and mimeType contains 'image/'"
    while True:
        resp = (
            drive.files()
            .list(
                q=query,
                fields="nextPageToken, files(id, name, modifiedTime, md5Checksum, size)",
                pageSize=1000,
                pageToken=page_token,
                supportsAllDrives=True,
                includeItemsFromAllDrives=True,
            )
            .execute()
        )
        files.extend(resp.get("files", []))
        page_token = resp.get("nextPageToken")
        if not page_token:
            break
    return files


def download_file_bytes(drive: Any, file_id: str) -> bytes:
    request = drive.files().get_media(fileId=file_id, supportsAllDrives=True)
    buffer = io.BytesIO()
    downloader = MediaIoBaseDownload(buffer, request)
    done = False
    while not done:
        _, done = downloader.next_chunk()
    return buffer.getvalue()


def fetch_employee_nik_map() -> dict[str, str]:
    """Return mapping of normalized NIK (and lstrip('0')) -> canonical personnel_number from PostgreSQL."""
    db_url = os.environ.get("DATABASE_URL")
    if not db_url or not psycopg:
        return {}

    nik_map: dict[str, str] = {}
    queries = [
        """
        SELECT DISTINCT btrim(personnel_number) AS nik
        FROM bq_raw.p_emps
        WHERE personnel_number IS NOT NULL
          AND btrim(personnel_number) <> ''
          AND data_period = (SELECT MAX(data_period) FROM bq_raw.p_emps)
        """,
        'SELECT DISTINCT btrim("nik") AS nik FROM "Profile" WHERE "nik" IS NOT NULL AND btrim("nik") <> \'\'',
        "SELECT DISTINCT btrim(personnel_number) AS nik FROM hr_employee_profiles WHERE personnel_number IS NOT NULL AND btrim(personnel_number) <> ''",
    ]
    with psycopg.connect(clean_pg_uri(db_url)) as conn:
        for sql in queries:
            try:
                with conn.cursor() as cur:
                    cur.execute(sql)
                    for (nik,) in cur.fetchall():
                        if not nik:
                            continue
                        clean_nik = str(nik).strip()
                        nik_map.setdefault(clean_nik, clean_nik)
                        stripped = clean_nik.lstrip("0")
                        if stripped:
                            nik_map.setdefault(stripped, clean_nik)
            except Exception:
                conn.rollback()
    return nik_map


def update_profile_photo_urls(synced_niks: list[str]) -> int:
    db_url = os.environ.get("DATABASE_URL")
    if not db_url or not psycopg or not synced_niks:
        return 0
    updated = 0
    with psycopg.connect(clean_pg_uri(db_url)) as conn:
        with conn.cursor() as cur:
            for nik in synced_niks:
                url = f"/api/employee-photos/{nik}"
                cur.execute(
                    """
                    UPDATE "Profile"
                    SET "photoUrl" = %s
                    WHERE "nik" = %s
                      AND ("photoUrl" IS NULL OR "photoUrl" = '' OR "photoUrl" LIKE '/api/employee-photos/%%' OR "photoUrl" LIKE '/uploads/employee-photos/%%')
                    """,
                    (url, nik),
                )
                updated += cur.rowcount
        conn.commit()
    return updated


def main() -> None:
    parser = argparse.ArgumentParser(description="Incremental Google Drive employee photo sync")
    parser.add_argument("--folder-id", default=None, help="Google Drive folder ID")
    parser.add_argument("--force", action="store_true", help="Re-download and re-compress all photos")
    parser.add_argument("--all", action="store_true", help="Download all Drive photos even if NIK is not in employee DB")
    parser.add_argument("--limit", type=int, default=0, help="Max number of photos to download in this run (0 = all)")
    parser.add_argument("--max-size", type=int, default=400, help="Max width/height in px (default: 400)")
    args = parser.parse_args()

    project_root = Path(__file__).resolve().parent.parent
    load_dotenv(project_root / ".env")

    folder_id = args.folder_id or os.environ.get("GDRIVE_PHOTO_FOLDER_ID") or DEFAULT_FOLDER_ID
    photo_dir_env = os.environ.get("EMPLOYEE_PHOTO_DIR")
    photo_dir = Path(photo_dir_env) if photo_dir_env else (project_root / "public" / "uploads" / "employee-photos")
    if not photo_dir.is_absolute():
        photo_dir = project_root / photo_dir
    photo_dir.mkdir(parents=True, exist_ok=True)

    state_file = photo_dir / ".sync-state.json"
    state: dict[str, dict[str, str]] = {}
    if state_file.is_file() and not args.force:
        try:
            state = json.loads(state_file.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            state = {}

    employee_nik_map: dict[str, str] = {}
    if not args.all:
        employee_nik_map = fetch_employee_nik_map()
        print(f"Loaded {len(set(employee_nik_map.values()))} employee NIKs from PostgreSQL.")

    drive = build_drive_client(project_root)
    print(f"Listing images from Google Drive folder: {folder_id}")
    files = list_drive_images(drive, folder_id)
    print(f"Found {len(files)} image files in Drive.")

    downloaded = 0
    skipped_unchanged = 0
    skipped_not_in_db = 0
    skipped_no_nik = 0
    failed = 0
    synced_niks: list[str] = []

    try:
        for item in files:
            if args.limit and downloaded >= args.limit:
                break
            file_id = item["id"]
            name = item.get("name", "")
            match = NIK_FROM_FILENAME.search(name)
            if not match:
                skipped_no_nik += 1
                continue

            raw_nik = match.group(1).strip()
            if employee_nik_map:
                matched_nik = employee_nik_map.get(raw_nik) or employee_nik_map.get(raw_nik.lstrip("0"))
                if not matched_nik:
                    skipped_not_in_db += 1
                    continue
                nik = matched_nik
            else:
                nik = raw_nik
            target_path = photo_dir / f"{nik}.jpg"
            prev = state.get(file_id)
            modified_time = item.get("modifiedTime", "")
            md5 = item.get("md5Checksum", "")

            if (
                not args.force
                and target_path.is_file()
                and target_path.stat().st_size > 0
                and (
                    prev is None
                    or (prev.get("modifiedTime") == modified_time and prev.get("md5Checksum") == md5)
                )
            ):
                if prev is None:
                    state[file_id] = {
                        "nik": nik,
                        "name": name,
                        "modifiedTime": modified_time,
                        "md5Checksum": md5,
                    }
                    synced_niks.append(nik)
                skipped_unchanged += 1
                continue

            try:
                raw_bytes = download_file_bytes(drive, file_id)
                compressed = compress_image_bytes(raw_bytes, max_size=args.max_size)
                target_path.write_bytes(compressed)
                state[file_id] = {
                    "nik": nik,
                    "name": name,
                    "modifiedTime": modified_time,
                    "md5Checksum": md5,
                }
                synced_niks.append(nik)
                downloaded += 1
                if downloaded % 25 == 0:
                    state_file.write_text(json.dumps(state, indent=2), encoding="utf-8")
                    print(f"  Synced {downloaded} photos (checkpoint saved)...")
            except Exception as exc:  # noqa: BLE001
                failed += 1
                print(f"  [WARN] Failed {name} ({file_id}): {exc}", file=sys.stderr)
    finally:
        state_file.write_text(json.dumps(state, indent=2), encoding="utf-8")

    db_updated = update_profile_photo_urls(synced_niks)

    print(
        f"Done! downloaded={downloaded}, unchanged={skipped_unchanged}, "
        f"skipped_not_in_db={skipped_not_in_db}, no_nik_pattern={skipped_no_nik}, "
        f"failed={failed}, db_profiles_updated={db_updated}"
    )


if __name__ == "__main__":
    main()
