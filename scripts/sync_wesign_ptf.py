#!/usr/bin/env python3
"""
Automates WeSign PTF export (Joget portal) and pushes the downloaded .xlsx
to Harmoni's /api/integrations/wesign-movement endpoint.

Requirements (for browser automation):
  pip install playwright
  playwright install chromium

Usage:
  python3 scripts/sync_wesign_ptf.py
  python3 scripts/sync_wesign_ptf.py --headed
  python3 scripts/sync_wesign_ptf.py --dry-run
  python3 scripts/sync_wesign_ptf.py --file /path/to/wesign.xlsx
"""

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.request
import uuid
from datetime import datetime
from pathlib import Path
from urllib.parse import urljoin

ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_WESIGN_URL = "https://wesign.sinarmasmining.com/jw/web/login"
DEFAULT_OUTPUT_DIR = ROOT_DIR / "data" / "private"


def load_dotenv(env_path: Path) -> None:
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


def download_wesign_excel(
    wesign_url: str,
    username: str,
    password: str,
    output_path: Path,
    headed: bool = False,
    timeout_ms: int = 60000,
) -> Path:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError as exc:
        raise RuntimeError(
            "Playwright belum terpasang. Jalankan:\n"
            "  pip install playwright && playwright install chromium"
        ) from exc

    output_path.parent.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=not headed)
        context = browser.new_context(
            accept_downloads=True,
            viewport={"width": 1440, "height": 900},
        )
        page = context.new_page()
        page.set_default_timeout(timeout_ms)

        try:
            print(f"[1/6] Membuka halaman login WeSign: {wesign_url}")
            page.goto(wesign_url, wait_until="domcontentloaded")

            print(f"[2/6] Login sebagai '{username}'...")
            user_input = page.locator(
                'input[name="j_username"], #j_username, input[placeholder*="Username" i], input[type="text"]'
            ).first
            pass_input = page.locator(
                'input[name="j_password"], #j_password, input[type="password"]'
            ).first
            user_input.fill(username)
            pass_input.fill(password)

            submit_btn = page.locator(
                'button[type="submit"], input[type="submit"], button:has-text("Login")'
            ).first
            submit_btn.click()
            page.wait_for_load_state("networkidle")

            print('[3/6] Membuka aplikasi "PTF Approval"...')
            ptf_link = page.locator('a:has-text("PTF Approval"), :text("PTF Approval")').first
            ptf_link.wait_for(state="visible")
            pages_before = len(context.pages)
            ptf_link.click()
            page.wait_for_timeout(1500)
            if len(context.pages) > pages_before:
                page = context.pages[-1]
                page.set_default_timeout(timeout_ms)
            page.wait_for_load_state("networkidle")
            print(f"      URL aktif: {page.url}")

            print('[4/6] Menuju submenu "Download All Request RPA WeSign X Harmoni"...')
            sub_link = page.locator('a:has-text("Download All Request")').first
            sub_link.wait_for(state="attached")
            sub_href = sub_link.get_attribute("href")
            if sub_href and not sub_href.startswith("#") and not sub_href.startswith("javascript"):
                target_url = urljoin(page.url, sub_href)
                print(f'[5/6] Membuka URL submenu langsung: {target_url}')
                page.goto(target_url, wait_until="networkidle")
            else:
                print('[5/6] Klik menu & submenu...')
                if not sub_link.is_visible():
                    rpa_menu = page.locator('li a:has-text("RPA Wesign X Harmoni")').first
                    rpa_menu.click()
                    page.wait_for_timeout(500)
                sub_link.click()
                page.wait_for_load_state("networkidle")

            print('[6/6] Scroll ke bawah & klik tombol "Excel" untuk download...')
            page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
            excel_link = page.locator('a:has-text("Excel"), button:has-text("Excel")').last
            excel_link.scroll_into_view_if_needed()
            excel_link.wait_for(state="visible")

            with page.expect_download() as download_info:
                excel_link.click()
            download = download_info.value
            download.save_as(str(output_path))
            print(f"[OK] File Excel tersimpan: {output_path}")
            return output_path
        except Exception:
            debug_png = output_path.parent / "wesign_debug.png"
            try:
                page.screenshot(path=str(debug_png), full_page=True)
                print(f"[DEBUG] Screenshot error tersimpan di: {debug_png} (URL: {page.url})")
            except Exception:
                pass
            raise
        finally:
            context.close()
            browser.close()


def push_excel_to_harmoni(
    file_path: Path,
    harmoni_url: str,
    api_key: str,
    dry_run: bool = False,
) -> dict:
    if not file_path.exists():
        raise FileNotFoundError(f"File tidak ditemukan: {file_path}")

    endpoint = f"{harmoni_url.rstrip('/')}/api/integrations/wesign-movement"
    if dry_run:
        endpoint += "?dryRun=true"

    boundary = f"----HarmoniWeSignSync{uuid.uuid4().hex}"
    file_bytes = file_path.read_bytes()
    filename = file_path.name

    body_parts = [
        f"--{boundary}\r\n".encode("utf-8"),
        f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'.encode("utf-8"),
        b"Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n",
        file_bytes,
        f"\r\n--{boundary}--\r\n".encode("utf-8"),
    ]
    payload = b"".join(body_parts)

    req = urllib.request.Request(
        endpoint,
        data=payload,
        method="POST",
        headers={
            "x-api-key": api_key,
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "Content-Length": str(len(payload)),
        },
    )

    print(f"[SYNC] Mengirim {filename} ({len(file_bytes):,} bytes) ke {endpoint} ...")
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            raw = resp.read().decode("utf-8")
            return json.loads(raw)
    except urllib.error.HTTPError as err:
        detail = err.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"HTTP {err.code} dari Harmoni: {detail}") from err


def main() -> int:
    load_dotenv(ROOT_DIR / ".env")

    parser = argparse.ArgumentParser(description="Sync WeSign PTF requests into Harmoni")
    parser.add_argument("--headed", action="store_true", help="Tampilkan browser Chromium saat berjalan")
    parser.add_argument("--dry-run", action="store_true", help="Staging & validasi saja tanpa commit ke DB")
    parser.add_argument("--file", type=str, help="Skip download WeSign dan langsung push file .xlsx lokal")
    parser.add_argument(
        "--harmoni-url",
        type=str,
        default=os.environ.get("HARMONI_URL") or os.environ.get("NEXTAUTH_URL") or "http://localhost:3000",
        help="Base URL Harmoni (default: HARMONI_URL / NEXTAUTH_URL)",
    )
    args = parser.parse_args()

    api_key = os.environ.get("WESIGN_API_KEY", "").strip()
    if not api_key:
        print("ERROR: WESIGN_API_KEY belum diset di .env / environment.", file=sys.stderr)
        return 1

    if args.file:
        excel_path = Path(args.file).expanduser().resolve()
    else:
        wesign_url = os.environ.get("WESIGN_URL", DEFAULT_WESIGN_URL).strip()
        username = os.environ.get("WESIGN_USERNAME", "rpaharmoni").strip()
        password = os.environ.get("WESIGN_PASSWORD", "").strip()
        if not password:
            print(
                "ERROR: WESIGN_PASSWORD belum diset di .env / environment.\n"
                "Tambahkan WESIGN_USERNAME dan WESIGN_PASSWORD di .env sebelum menjalankan otomasi.",
                file=sys.stderr,
            )
            return 1

        stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        excel_path = DEFAULT_OUTPUT_DIR / f"wesign_ptf_{stamp}.xlsx"
        download_wesign_excel(
            wesign_url=wesign_url,
            username=username,
            password=password,
            output_path=excel_path,
            headed=args.headed,
        )

    result = push_excel_to_harmoni(
        file_path=excel_path,
        harmoni_url=args.harmoni_url,
        api_key=api_key,
        dry_run=args.dry_run,
    )
    print("[DONE] Hasil sinkronisasi Harmoni:")
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
