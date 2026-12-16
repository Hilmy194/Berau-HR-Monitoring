#!/usr/bin/env python3
"""
Automates WeSign PTF export (Joget portal) and pushes the downloaded .xlsx
to Harmoni's /api/integrations/wesign-movement endpoint.

Uses pure Python standard-library HTTP requests (http.cookiejar + urllib)
without needing any external packages or browser automation.

Usage:
  python3 scripts/sync_wesign_ptf.py
  python3 scripts/sync_wesign_ptf.py --dry-run
  python3 scripts/sync_wesign_ptf.py --file /path/to/wesign.xlsx
"""

from __future__ import annotations

import argparse
import http.cookiejar
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin

ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_WESIGN_URL = "https://wesign.sinarmasmining.com/jw/web/login"
DEFAULT_OUTPUT_DIR = ROOT_DIR / "data" / "private"
USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)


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


class JogetPageParser(HTMLParser):
    """Extracts forms, inputs, anchors, and clickable export elements from Joget HTML."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.forms: list[dict] = []
        self.links: list[dict] = []
        self.buttons: list[dict] = []
        self._current_form: dict | None = None
        self._current_link: dict | None = None
        self._current_button: dict | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        tag_l = tag.lower()

        if tag_l == "form":
            self._current_form = {
                "action": attr_map.get("action", ""),
                "method": (attr_map.get("method", "GET") or "GET").upper(),
                "inputs": [],
            }
        elif tag_l == "input" and self._current_form is not None:
            self._current_form["inputs"].append(
                {
                    "name": attr_map.get("name", ""),
                    "type": (attr_map.get("type", "text") or "text").lower(),
                    "value": attr_map.get("value", ""),
                }
            )
        elif tag_l == "a":
            self._current_link = {
                "href": attr_map.get("href", ""),
                "onclick": attr_map.get("onclick", ""),
                "class": attr_map.get("class", ""),
                "title": attr_map.get("title", ""),
                "text_parts": [],
            }
        elif tag_l == "button":
            self._current_button = {
                "type": (attr_map.get("type", "") or "").lower(),
                "onclick": attr_map.get("onclick", ""),
                "class": attr_map.get("class", ""),
                "text_parts": [],
            }

    def handle_data(self, data: str) -> None:
        if self._current_link is not None:
            self._current_link["text_parts"].append(data)
        if self._current_button is not None:
            self._current_button["text_parts"].append(data)

    def handle_endtag(self, tag: str) -> None:
        tag_l = tag.lower()
        if tag_l == "form" and self._current_form is not None:
            self.forms.append(self._current_form)
            self._current_form = None
        elif tag_l == "a" and self._current_link is not None:
            text = re.sub(r"\s+", " ", "".join(self._current_link["text_parts"])).strip()
            self.links.append(
                {
                    "href": self._current_link["href"],
                    "onclick": self._current_link["onclick"],
                    "class": self._current_link["class"],
                    "title": self._current_link["title"],
                    "text": text,
                }
            )
            self._current_link = None
        elif tag_l == "button" and self._current_button is not None:
            text = re.sub(r"\s+", " ", "".join(self._current_button["text_parts"])).strip()
            self.buttons.append(
                {
                    "type": self._current_button["type"],
                    "onclick": self._current_button["onclick"],
                    "class": self._current_button["class"],
                    "text": text,
                }
            )
            self._current_button = None


def _http_fetch(
    opener: urllib.request.OpenerDirector,
    url: str,
    *,
    data: bytes | None = None,
    headers: dict[str, str] | None = None,
    timeout_sec: int = 60,
    follow_meta_refresh: bool = True,
) -> tuple[str, bytes, dict[str, str]]:
    current_url = url
    current_data = data
    current_headers = headers

    for _ in range(4):
        req_headers = {"User-Agent": USER_AGENT}
        if current_headers:
            req_headers.update(current_headers)
        req = urllib.request.Request(
            current_url,
            data=current_data,
            method="POST" if current_data is not None else "GET",
            headers=req_headers,
        )
        with opener.open(req, timeout=timeout_sec) as resp:
            final_url = resp.geturl()
            body = resp.read()
            resp_headers = {k.lower(): v for k, v in resp.headers.items()}

        if follow_meta_refresh and "text/html" in resp_headers.get("content-type", "").lower():
            text_head = body[:2048].decode("utf-8", errors="ignore")
            meta_match = re.search(
                r"""<meta[^>]+http-equiv\s*=\s*['"]?refresh['"]?[^>]+content\s*=\s*['"][^'"]*url\s*=\s*([^'">\s]+)""",
                text_head,
                flags=re.IGNORECASE,
            )
            if meta_match:
                next_url = urljoin(final_url, meta_match.group(1).strip())
                if next_url != final_url:
                    current_url = next_url
                    current_data = None
                    current_headers = {"Referer": final_url}
                    continue

        return final_url, body, resp_headers

    return final_url, body, resp_headers


def _extract_js_url(onclick: str) -> str | None:
    if not onclick:
        return None
    m = re.search(
        r"""(?:window\.location(?:\.href)?|location\.href|document\.location|window\.open)\s*(?:=|\()\s*['"]([^'"]+)['"]""",
        onclick,
    )
    if m:
        return m.group(1)
    return None


def _find_link_url(parser: JogetPageParser, base_url: str, keywords: tuple[str, ...]) -> str | None:
    # 1. Exact or substring match on anchor text
    for link in parser.links:
        text_l = link["text"].lower()
        href = link["href"].strip()
        if any(kw in text_l for kw in keywords):
            if href and not href.startswith("#") and not href.lower().startswith("javascript:"):
                return urljoin(base_url, href)
            js_url = _extract_js_url(link["onclick"])
            if js_url:
                return urljoin(base_url, js_url)

    # 2. Fallback: match on title or href
    for link in parser.links:
        haystack = f"{link['title']} {link['href']}".lower()
        href = link["href"].strip()
        if any(kw in haystack for kw in keywords):
            if href and not href.startswith("#") and not href.lower().startswith("javascript:"):
                return urljoin(base_url, href)

    # 3. Fallback: button onclick
    for btn in parser.buttons:
        if any(kw in btn["text"].lower() for kw in keywords):
            js_url = _extract_js_url(btn["onclick"])
            if js_url:
                return urljoin(base_url, js_url)

    return None


def _find_excel_export_url(parser: JogetPageParser, base_url: str) -> str | None:
    # Priority 1: Explicit Excel link text, CSS class, or DisplayTag Excel parameter (-e=2)
    for link in parser.links:
        href = link["href"].strip()
        text_l = link["text"].lower()
        class_l = link["class"].lower()
        if not href or href.startswith("#") or href.lower().startswith("javascript:"):
            continue
        if (
            "excel" in text_l
            or "excel" in class_l
            or "-e=2" in href
            or "export=excel" in href.lower()
            or "exporttype=excel" in href.lower()
        ):
            return urljoin(base_url, href)

    # Priority 2: any button/anchor with onclick redirecting to an Excel export URL
    for item in [*parser.links, *parser.buttons]:
        text_l = item["text"].lower()
        if "excel" in text_l:
            js_url = _extract_js_url(item.get("onclick", ""))
            if js_url:
                return urljoin(base_url, js_url)

    # Priority 3: generic Joget/DisplayTag export link fallback
    for link in parser.links:
        href = link["href"].strip()
        if href and not href.startswith("#") and not href.lower().startswith("javascript:") and "6578706f7274" in href:
            return urljoin(base_url, href)

    return None


def _save_debug_html(output_path: Path, label: str, url: str, html_text: str) -> None:
    debug_html = output_path.parent / "wesign_debug.html"
    try:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        debug_html.write_text(f"<!-- {label} | URL: {url} -->\n{html_text}", encoding="utf-8")
        print(f"[DEBUG] HTML error tersimpan di: {debug_html} (URL: {url})")
    except Exception:
        pass


def download_wesign_excel_http(
    wesign_url: str,
    username: str,
    password: str,
    output_path: Path,
    timeout_sec: int = 60,
) -> Path:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    cookie_jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cookie_jar))

    print(f"[1/6] Membuka halaman login WeSign (HTTP): {wesign_url}")
    login_page_url, login_bytes, _ = _http_fetch(opener, wesign_url, timeout_sec=timeout_sec)
    login_html = login_bytes.decode("utf-8", errors="replace")

    login_parser = JogetPageParser()
    login_parser.feed(login_html)

    login_form = None
    for form in login_parser.forms:
        input_names = {inp["name"] for inp in form["inputs"]}
        if "j_username" in input_names or "j_password" in input_names or any(
            inp["type"] == "password" for inp in form["inputs"]
        ):
            login_form = form
            break

    form_data: dict[str, str] = {}
    if login_form:
        for inp in login_form["inputs"]:
            if inp["name"]:
                form_data[inp["name"]] = inp["value"]
        user_field = next(
            (inp["name"] for inp in login_form["inputs"] if inp["name"] == "j_username" or inp["type"] == "text"),
            "j_username",
        )
        pass_field = next(
            (inp["name"] for inp in login_form["inputs"] if inp["name"] == "j_password" or inp["type"] == "password"),
            "j_password",
        )
        form_data[user_field] = username
        form_data[pass_field] = password
        action_url = urljoin(login_page_url, login_form["action"] or "/jw/j_spring_security_check")
    else:
        form_data = {"j_username": username, "j_password": password}
        action_url = urljoin(login_page_url, "/jw/j_spring_security_check")

    print(f"[2/6] Login sebagai '{username}'...")
    encoded_form = urllib.parse.urlencode(form_data).encode("utf-8")
    parsed_origin = urllib.parse.urlsplit(login_page_url)
    origin = f"{parsed_origin.scheme}://{parsed_origin.netloc}"

    portal_url, portal_bytes, _ = _http_fetch(
        opener,
        action_url,
        data=encoded_form,
        headers={
            "Content-Type": "application/x-www-form-urlencoded",
            "Referer": login_page_url,
            "Origin": origin,
        },
        timeout_sec=timeout_sec,
    )
    portal_html = portal_bytes.decode("utf-8", errors="replace")

    if "/jw/web/login" in portal_url and ("j_password" in portal_html or "invalid" in portal_html.lower()):
        _save_debug_html(output_path, "login-failed", portal_url, portal_html)
        raise RuntimeError("Login WeSign gagal. Periksa WESIGN_USERNAME dan WESIGN_PASSWORD.")

    portal_parser = JogetPageParser()
    portal_parser.feed(portal_html)

    # Cek apakah link "Download All Request" sudah langsung ada, jika belum cari aplikasi "PTF Approval"
    sub_url = _find_link_url(portal_parser, portal_url, ("download all request",))
    if not sub_url:
        print('[3/6] Membuka aplikasi "PTF Approval"...')
        ptf_url = _find_link_url(portal_parser, portal_url, ("ptf approval",))
        if not ptf_url:
            # Joget DX loads published apps dynamically via /jw/web/json/apps/published/userviews
            apps_json_url = urljoin(portal_url, "/jw/web/json/apps/published/userviews?appCenter=true")
            try:
                _, apps_bytes, _ = _http_fetch(
                    opener,
                    apps_json_url,
                    headers={"Referer": portal_url, "Accept": "application/json"},
                    timeout_sec=timeout_sec,
                    follow_meta_refresh=False,
                )
                apps_payload = json.loads(apps_bytes.decode("utf-8", errors="replace"))
                for app in apps_payload.get("apps", []):
                    app_name = str(app.get("name") or "")
                    for uv in app.get("userviews", []):
                        uv_name = str(uv.get("name") or "")
                        uv_url = str(uv.get("url") or "").strip()
                        if uv_url and ("ptf approval" in uv_name.lower() or "ptf approval" in app_name.lower()):
                            ptf_url = urljoin(portal_url, uv_url)
                            break
                    if ptf_url:
                        break
            except Exception as exc:
                print(f"      [WARN] Gagal memuat JSON published apps: {exc}")

        if not ptf_url:
            _save_debug_html(output_path, "ptf-link-not-found", portal_url, portal_html)
            raise RuntimeError('Link "PTF Approval" tidak ditemukan setelah login WeSign.')

        app_url, app_bytes, _ = _http_fetch(
            opener,
            ptf_url,
            headers={"Referer": portal_url},
            timeout_sec=timeout_sec,
        )
        app_html = app_bytes.decode("utf-8", errors="replace")
        print(f"      URL aktif: {app_url}")

        app_parser = JogetPageParser()
        app_parser.feed(app_html)

        print('[4/6] Mencari submenu "Download All Request RPA WeSign X Harmoni"...')
        sub_url = _find_link_url(app_parser, app_url, ("download all request",))
        if not sub_url:
            _save_debug_html(output_path, "download-all-request-not-found", app_url, app_html)
            raise RuntimeError('Submenu "Download All Request" tidak ditemukan di halaman PTF Approval.')
        referer_for_sub = app_url
    else:
        referer_for_sub = portal_url

    print(f"[5/6] Membuka halaman daftar request: {sub_url}")
    list_url, list_bytes, _ = _http_fetch(
        opener,
        sub_url,
        headers={"Referer": referer_for_sub},
        timeout_sec=timeout_sec,
    )
    list_html = list_bytes.decode("utf-8", errors="replace")

    list_parser = JogetPageParser()
    list_parser.feed(list_html)

    excel_url = _find_excel_export_url(list_parser, list_url)
    if not excel_url:
        _save_debug_html(output_path, "excel-export-link-not-found", list_url, list_html)
        raise RuntimeError('Tombol/link export "Excel" tidak ditemukan di halaman WeSign.')

    print(f'[6/6] Mengunduh file Excel langsung: {excel_url}')
    _, excel_bytes, excel_headers = _http_fetch(
        opener,
        excel_url,
        headers={"Referer": list_url},
        timeout_sec=timeout_sec,
    )

    content_type = excel_headers.get("content-type", "").lower()
    if "text/html" in content_type or excel_bytes.lstrip().startswith((b"<!DOCTYPE", b"<html", b"<HTML")):
        _save_debug_html(
            output_path,
            "excel-returned-html",
            excel_url,
            excel_bytes.decode("utf-8", errors="replace"),
        )
        raise RuntimeError(
            "Response export WeSign berupa HTML (bukan file Excel). Cek data/private/wesign_debug.html."
        )

    if len(excel_bytes) < 100:
        raise RuntimeError("File Excel dari WeSign kosong atau terlalu kecil.")

    output_path.write_bytes(excel_bytes)
    print(f"[OK] File Excel tersimpan ({len(excel_bytes):,} bytes): {output_path}")
    return output_path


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
        download_wesign_excel_http(
            wesign_url=wesign_url,
            username=username,
            password=password,
            output_path=excel_path,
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
