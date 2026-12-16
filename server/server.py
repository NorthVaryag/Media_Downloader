"""NorrKald Grabber — локальный сервер на yt-dlp. Слушает только 127.0.0.1."""
import json, os, platform, subprocess, threading, time, uuid, re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import yt_dlp
from yandex_music import Client as YandexClient

HOST, PORT = "127.0.0.1", 8765
DEFAULT_DIR = Path.home() / "Downloads" / "Media_Downloader"
JOBS = {}
SLOTS = threading.Semaphore(2)  # одновременных загрузок


class Cancelled(Exception):
    pass


def make_hook(job):
    def hook(d):
        if job["cancel"]:
            raise Cancelled()
        info = d.get("info_dict") or {}
        job["title"] = info.get("title") or job["title"]
        job["thumb"] = info.get("thumbnail") or job["thumb"]
        job["site"] = info.get("extractor_key") or job["site"]
        if info.get("playlist_index") and info.get("n_entries"):
            job["item"] = f'{info["playlist_index"]}/{info["n_entries"]}'
        if d["status"] == "downloading":
            total = d.get("total_bytes") or d.get("total_bytes_estimate")
            job["progress"] = round(d["downloaded_bytes"] / total * 100, 1) if total else 0
            job["speed"] = d.get("speed")
            job["eta"] = d.get("eta")
            job["stage"] = "downloading"
        elif d["status"] == "finished":
            job["stage"] = "processing"
            job["progress"] = 100
    return hook


def is_yandex_music(url):
    return "music.yandex." in str(url).lower()


YANDEX_TOKEN_FILE = Path(__file__).resolve().parent / "yandex_token.json"
_yandex_client = None
_yandex_lock = threading.Lock()


def yandex_track_ids(url):
    """Extract album and track IDs from a normal Yandex Music track URL."""
    m = re.search(r"/album/(\d+)(?:[^#?]*)/track/(\d+)", str(url))
    if not m:
        # Also accept links with query strings and trailing slashes.
        m = re.search(r"/album/(\d+)/track/(\d+)", str(url))
    if not m:
        raise ValueError("Не удалось распознать ссылку на отдельный трек Яндекс Музыки")
    return m.group(2), m.group(1)


def get_yandex_client(job=None):
    """Authenticate lazily; publish device-flow details to the extension for this job."""
    global _yandex_client
    with _yandex_lock:
        if _yandex_client is not None:
            return _yandex_client

        token = ""
        if YANDEX_TOKEN_FILE.is_file():
            try:
                saved = json.loads(YANDEX_TOKEN_FILE.read_text(encoding="utf-8"))
                token = saved.get("access_token", "")
            except Exception:
                token = ""

        if token:
            try:
                client = YandexClient(token).init()
                _yandex_client = client
                return client
            except Exception:
                print("[NorrKald] Сохранённый токен Яндекса недействителен; потребуется повторный вход.")

        print("\n[NorrKald] Для скачивания из Яндекс Музыки требуется авторизация.")
        print("[NorrKald] Сейчас будет показан одноразовый код. Откройте страницу Яндекса и подтвердите вход.")
        client = YandexClient()

        def show_device_code(code):
            if job is not None:
                job["auth_url"] = code.verification_url
                job["auth_code"] = code.user_code
                job["auth_notice_sent"] = False
            print("\n[NorrKald] Ожидается подтверждение входа в Яндекс Музыку через расширение.")
            print("Код подтверждения:", code.user_code)

        oauth = client.device_auth(on_code=show_device_code)
        token = oauth.access_token
        if not token:
            raise RuntimeError("Яндекс не выдал access token")
        YANDEX_TOKEN_FILE.write_text(
            json.dumps({"access_token": token}, ensure_ascii=False), encoding="utf-8"
        )
        try:
            os.chmod(YANDEX_TOKEN_FILE, 0o600)
        except OSError:
            pass
        _yandex_client = YandexClient(token).init()
        print("[NorrKald] Яндекс Музыка авторизована. Токен сохранён локально.\n")
        return _yandex_client


def download_yandex_track(job, p):
    """Download a single track through the authenticated Yandex Music client."""
    track_id, album_id = yandex_track_ids(job["url"])
    # Set the site before OAuth starts: the extension polls /jobs while the
    # blocking device_auth() waits, and needs this marker to open the consent tab.
    job["site"] = "YandexMusic"
    job["stage"] = "authorizing"
    client = get_yandex_client(job)
    job["stage"] = "processing"
    tracks = client.tracks([f"{track_id}:{album_id}"])
    if not tracks:
        raise RuntimeError("Яндекс Музыка не вернула информацию об этом треке")
    # Current yandex-music API returns a full Track object here; fetch_track()
    # exists on older TrackShort objects and is not present on Track.
    track = tracks[0]
    artists = ", ".join(a.name for a in (track.artists or []) if getattr(a, "name", None))
    title = track.title or f"Yandex track {track_id}"
    safe_name = re.sub(r'[<>:"/\\|?*]+', "_", f"{artists} - {title}".strip(" -"))[:160]
    folder = Path(p.get("folder") or DEFAULT_DIR).expanduser()
    folder.mkdir(parents=True, exist_ok=True)
    job["folder"] = str(folder)
    # Do not assume every track offers MP3 320 kbps. Yandex can return
    # different variants per track/account (for example, MP3 192 only).
    # Ask the API for the actual variants and select the best full-length
    # MP3 available; fall back to AAC only if no full MP3 variant exists.
    variants = track.get_download_info()
    variants = [v for v in (variants or []) if not getattr(v, "preview", False)]
    preferred_codec = "mp3" if p.get("afmt", "mp3") == "mp3" else p.get("afmt", "mp3")
    codec_order = [preferred_codec]
    if preferred_codec == "mp3":
        codec_order.append("aac")
    selected = None
    for codec in codec_order:
        candidates = [v for v in variants if (getattr(v, "codec", "") or "").lower() == codec]
        if candidates:
            selected = max(candidates, key=lambda v: int(getattr(v, "bitrate_in_kbps", 0) or 0))
            break

    if selected is None:
        raise RuntimeError(
            "Яндекс Музыка не предоставила полный вариант этого трека. "
            "Проверьте доступность трека и подписку аккаунта."
        )

    ext = "mp3" if selected.codec == "mp3" else "aac"
    destination = folder / f"{safe_name} [{track_id}].{ext}"
    job["title"] = title
    job["site"] = "YandexMusic"
    job["progress"] = 5
    job["stage"] = "downloading"
    # Download the exact variant returned by Yandex instead of forcing 320 kbps.
    selected.download(str(destination))
    job["progress"] = 100
    job["stage"] = "processing"


def build_opts(job, p):
    folder = Path(p.get("folder") or DEFAULT_DIR).expanduser()
    folder.mkdir(parents=True, exist_ok=True)
    job["folder"] = str(folder)
    prefix = "%(playlist_index&{} - |)s" if p.get("playlist") else ""
    sub = "%(playlist_title|)s/" if p.get("playlist") else ""
    o = {
        "outtmpl": str(folder / (sub + prefix + "%(title).150B [%(id)s].%(ext)s")),
        "noplaylist": not p.get("playlist"),
        "quiet": True, "no_warnings": True,
        "progress_hooks": [make_hook(job)],
        "concurrent_fragment_downloads": 4, "retries": 5, "sleep_interval_subtitles": 1,
    }
    pp = []
    if p.get("mode") == "audio":
        fmt = p.get("afmt", "mp3")
        o["format"] = "bestaudio/best"
        ex = {"key": "FFmpegExtractAudio", "preferredcodec": fmt}
        if fmt in ("mp3", "m4a"):
            ex["preferredquality"] = "192"
        pp.append(ex)
    else:
        q = str(p.get("quality", "best"))
        o["format"] = "bv*+ba/b" if q == "best" else f"bv*[height<={q}]+ba/b[height<={q}]"
        o["merge_output_format"] = "mp4"
    if p.get("subs") and p.get("mode") != "audio":
        o.update(writesubtitles=True, writeautomaticsub=False, subtitleslangs=["ru", "en"])
        pp.append({"key": "FFmpegEmbedSubtitle"})
    if p.get("thumb"):
        o["writethumbnail"] = True
        pp.append({"key": "FFmpegThumbnailsConvertor", "format": "jpg", "when": "before_dl"})
        pp.append({"key": "FFmpegMetadata", "add_metadata": True})
        pp.append({"key": "EmbedThumbnail"})
    o["postprocessors"] = pp
    return o


def attempt(job, p):
    if is_yandex_music(job.get("url", "")):
        download_yandex_track(job, p)
        return
    with yt_dlp.YoutubeDL(build_opts(job, p)) as y:
        y.extract_info(job["url"], download=True)


def run(job, p):
    with SLOTS:
        if job["cancel"]:
            job["status"] = "cancelled"
            return
        job["status"] = "running"
        try:
            try:
                attempt(job, p)
            except Exception as e:
                if job["cancel"] or isinstance(e, Cancelled):
                    raise
                # субтитры — не повод ронять всю загрузку (YouTube часто отвечает 429)
                if p.get("subs") and "subtitle" in str(e).lower():
                    job["warn"] = "субтитры не скачались (YouTube ограничил запросы)"
                    job["progress"], job["stage"] = 0, ""
                    attempt(job, {**p, "subs": False})
                else:
                    raise
            job["status"], job["progress"], job["stage"] = "done", 100, "done"
        except Exception as e:
            if job["cancel"] or isinstance(e, Cancelled):
                job["status"] = "cancelled"
            else:
                message = str(e)
                job["status"], job["error"] = "error", message[:700]


def new_job(p):
    jid = uuid.uuid4().hex[:10]
    job = {"id": jid, "url": p["url"], "title": p["url"], "thumb": "", "site": "",
           "mode": p.get("mode", "video"), "status": "queued", "stage": "", "progress": 0,
           "speed": None, "eta": None, "item": "", "error": "", "warn": "", "folder": "",
           "auth_url": "", "auth_code": "", "auth_notice_sent": False,
           "created": int(time.time()), "cancel": False, "params": p}
    JOBS[jid] = job
    threading.Thread(target=run, args=(job, p), daemon=True).start()
    return jid


def get_info(url):
    info_opts = {"quiet": True, "no_warnings": True, "noplaylist": True,
                 "extract_flat": "in_playlist", "skip_download": True}
    if is_yandex_music(url):
        # Metadata preview must not trigger OAuth. Authentication starts only on /download.
        try:
            track_id, album_id = yandex_track_ids(url)
            return {"title": f"Трек Яндекс Музыки {track_id}", "uploader": "Яндекс Музыка",
                    "duration": None, "thumbnail": "", "isPlaylist": False,
                    "count": 0, "heights": [], "site": "YandexMusic"}
        except Exception as e:
            raise ValueError(str(e))
    with yt_dlp.YoutubeDL(info_opts) as y:
        i = y.extract_info(url, download=False)
    pl = i.get("_type") == "playlist"
    heights = sorted({f["height"] for f in i.get("formats") or [] if f.get("height")}, reverse=True)
    thumb = i.get("thumbnail") or next((t["url"] for t in (i.get("thumbnails") or [])[::-1] if t.get("url")), "")
    return {"title": i.get("title"), "uploader": i.get("uploader") or i.get("channel"),
            "duration": i.get("duration"), "thumbnail": thumb, "isPlaylist": pl,
            "count": len(i.get("entries") or []) if pl else 0,
            "heights": heights, "site": i.get("extractor_key")}


def open_folder(path):
    path = str(path)
    if not os.path.isdir(path):
        os.makedirs(path, exist_ok=True)
    if platform.system() == "Windows":
        os.startfile(path)
    elif platform.system() == "Darwin":
        subprocess.Popen(["open", path])
    else:
        subprocess.Popen(["xdg-open", path])


class Handler(BaseHTTPRequestHandler):
    def _ok_origin(self):
        return (self.headers.get("Origin") or "").startswith("chrome-extension://")

    def _send(self, code, data):
        try:
            body = json.dumps(data, ensure_ascii=False).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            if self.headers.get("Origin"):
                self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        except (ConnectionError, TimeoutError, OSError):
            pass  # клиент (окно расширения) закрылся, не дождавшись ответа

    def do_OPTIONS(self):
        if not self._ok_origin():
            return self._send(403, {"error": "forbidden"})
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", self.headers["Origin"])
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_POST(self):
        if not self._ok_origin():
            return self._send(403, {"error": "forbidden"})
        try:
            n = int(self.headers.get("Content-Length", 0))
            b = json.loads(self.rfile.read(n) or b"{}")
            path = self.path
            if path == "/ping":
                return self._send(200, {"ok": True, "folder": str(DEFAULT_DIR)})
            if path == "/jobs":
                jobs = [{k: v for k, v in j.items() if k != "cancel"} for j in JOBS.values()]
                return self._send(200, {"ok": True, "jobs": sorted(jobs, key=lambda j: -j["created"])})
            if path == "/info":
                return self._send(200, get_info(b["url"]))
            if path == "/download":
                if not str(b.get("url", "")).startswith(("http://", "https://")):
                    return self._send(400, {"error": "Некорректная ссылка"})
                return self._send(200, {"ok": True, "id": new_job(b)})
            if path == "/cancel":
                if b.get("id") in JOBS:
                    JOBS[b["id"]]["cancel"] = True
                return self._send(200, {"ok": True})
            if path == "/clear":
                for k in [k for k, j in JOBS.items() if j["status"] in ("done", "error", "cancelled")]:
                    del JOBS[k]
                return self._send(200, {"ok": True})
            if path == "/open":
                job = JOBS.get(b.get("id"))
                open_folder((job and job["folder"]) or b.get("folder") or DEFAULT_DIR)
                return self._send(200, {"ok": True})
            self._send(404, {"error": "not found"})
        except Exception as e:
            self._send(500, {"error": str(e)[:300]})

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    DEFAULT_DIR.mkdir(parents=True, exist_ok=True)
    print(f"NorrKald Media Downloader: http://{HOST}:{PORT}\nПапка по умолчанию: {DEFAULT_DIR}")
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
