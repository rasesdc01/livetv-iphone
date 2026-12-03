#!/usr/bin/env python3
"""
LiveTV — Servidor local y proxy HLS/DASH para iPhone y navegador.
Usa exclusivamente la librería estándar de Python 3.
"""

from __future__ import annotations

import gzip
import hashlib
import http.server
import ipaddress
import json
import mimetypes
import os
import posixpath
import re
import socket
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Dict, Optional, Tuple

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CACHE_DIR = os.path.join(BASE_DIR, ".cache")
DEFAULT_PLAYLIST_URL = "https://iptv-org.github.io/iptv/index.m3u"
PLAYLIST_TTL_SECONDS = 1800  # 30 minutos
DEFAULT_UA = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) "
    "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
)

STATIC_FILES = {
    "index.html",
    "styles.css",
    "m3u.js",
    "player.js",
    "app.js",
    "manifest.webmanifest",
    "sw.js",
}
STATIC_PREFIXES = ("icons/", "vendor/")

MIME_OVERRIDES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
}

URI_ATTR_RE = re.compile(r'(URI=)"([^"]+)"')

# Contexto SSL tolerante exclusivo para servidores IPTV comunitarios en /api/proxy
PROXY_SSL_CONTEXT = ssl.create_default_context()
PROXY_SSL_CONTEXT.check_hostname = False
PROXY_SSL_CONTEXT.verify_mode = ssl.CERT_NONE


def get_lan_ip() -> str:
    """Detecta la IP LAN activa sin enviar tráfico a la red."""
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.connect(("8.8.8.8", 80))
        ip = sock.getsockname()[0]
        if ip and not ip.startswith("127."):
            return ip
    except OSError:
        pass
    finally:
        sock.close()
    return "127.0.0.1"


def is_forbidden_ip(ip_str: str) -> bool:
    """Devuelve True si la IP apunta a loopback, link-local, multicast o no especificada."""
    try:
        ip = ipaddress.ip_address(ip_str)
    except ValueError:
        return True
    return bool(ip.is_loopback or ip.is_link_local or ip.is_unspecified or ip.is_multicast)


def validate_remote_url(raw_url: str) -> urllib.parse.ParseResult:
    """Valida esquema http/https y previene SSRF hacia loopback/link-local."""
    parsed = urllib.parse.urlparse(raw_url.strip())
    if parsed.scheme not in ("http", "https"):
        raise ValueError("Esquema no permitido; solo http o https.")
    host = parsed.hostname
    if not host:
        raise ValueError("URL sin host válido.")

    host_lower = host.lower().rstrip(".")
    if host_lower in ("localhost", "localhost.localdomain"):
        raise ValueError("Host local no permitido.")

    # Si es IP literal, validar directamente
    try:
        ipaddress.ip_address(host_lower)
        if is_forbidden_ip(host_lower):
            raise ValueError("Dirección IP local no permitida.")
        return parsed
    except ValueError as exc:
        if "no permitida" in str(exc):
            raise

    # Resolver DNS y verificar todas las IPs devueltas
    try:
        infos = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80), type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise ValueError(f"No se pudo resolver el host: {exc}") from exc

    if not infos:
        raise ValueError("Sin direcciones IP resueltas.")

    for info in infos:
        ip_candidate = info[4][0].split("%")[0]
        if is_forbidden_ip(ip_candidate):
            raise ValueError("Destino hacia red local/loopback bloqueado.")

    return parsed


class SafeRedirectHandler(urllib.request.HTTPRedirectHandler):
    """Valida cada destino de redirección HTTP para evitar SSRF vía 301/302."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        abs_url = urllib.parse.urljoin(req.full_url, newurl)
        validate_remote_url(abs_url)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def build_opener(use_tolerant_ssl: bool) -> urllib.request.OpenerDirector:
    handlers = [SafeRedirectHandler()]
    if use_tolerant_ssl:
        handlers.append(urllib.request.HTTPSHandler(context=PROXY_SSL_CONTEXT))
    else:
        handlers.append(urllib.request.HTTPSHandler())
    return urllib.request.build_opener(*handlers)


MEDIA_EXT_RE = re.compile(r"\.(m3u8|m3u|ts|m4s|mp4|aac|mp3|key|vtt|mpd)$", re.IGNORECASE)


def _extract_media_ext(target_url: str) -> str:
    try:
        path = urllib.parse.urlparse(target_url).path
        match = MEDIA_EXT_RE.search(path)
        return f".{match.group(1).lower()}" if match else ""
    except Exception:
        return ""


def build_proxy_url(target_url: str, ua: str = "", ref: str = "", public_origin: str = "") -> str:
    params = [("url", target_url)]
    if ua:
        params.append(("ua", ua))
    if ref:
        params.append(("ref", ref))
    prefix = public_origin.rstrip("/") if public_origin else ""
    ext = _extract_media_ext(target_url)
    suffix = f"/stream{ext}" if ext else ""
    return f"{prefix}/api/proxy{suffix}?" + urllib.parse.urlencode(params)


def rewrite_hls_manifest(
    text: str,
    base_url: str,
    ua: str = "",
    ref: str = "",
    public_origin: str = "",
) -> str:
    """Reescribe URIs en líneas y atributos URI="..." de manifiestos HLS."""
    out_lines = []
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            out_lines.append("")
            continue
        if line.startswith("#"):
            if 'URI="' in raw_line:
                def _replace_attr(match: re.Match[str]) -> str:
                    prefix, rel_uri = match.group(1), match.group(2)
                    abs_uri = urllib.parse.urljoin(base_url, rel_uri)
                    return f'{prefix}"{build_proxy_url(abs_uri, ua, ref, public_origin)}"'

                out_lines.append(URI_ATTR_RE.sub(_replace_attr, raw_line))
            else:
                out_lines.append(raw_line)
        else:
            abs_uri = urllib.parse.urljoin(base_url, line)
            out_lines.append(build_proxy_url(abs_uri, ua, ref, public_origin))
    return "\n".join(out_lines) + "\n"


def get_cached_playlist(url: str, force_refresh: bool = False) -> bytes:
    """Descarga y cachea la lista M3U por 30 minutos."""
    validate_remote_url(url)
    os.makedirs(CACHE_DIR, exist_ok=True)
    if url == DEFAULT_PLAYLIST_URL:
        cache_name = "index.m3u"
    else:
        digest = hashlib.sha256(url.encode("utf-8")).hexdigest()[:16]
        cache_name = f"playlist_{digest}.m3u"
    cache_path = os.path.join(CACHE_DIR, cache_name)

    now = time.time()
    if not force_refresh and os.path.isfile(cache_path):
        age = now - os.path.getmtime(cache_path)
        if age < PLAYLIST_TTL_SECONDS:
            with open(cache_path, "rb") as fh:
                data = fh.read()
                if data:
                    return data

    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": DEFAULT_UA,
            "Accept": "*/*",
        },
    )
    opener = build_opener(use_tolerant_ssl=False)
    try:
        with opener.open(req, timeout=25) as resp:
            data = resp.read()
        if data:
            tmp_path = cache_path + ".tmp"
            with open(tmp_path, "wb") as fh:
                fh.write(data)
            os.replace(tmp_path, cache_path)
        return data
    except Exception:
        # Si falla la red pero hay caché antiguo, devolver respaldo
        if os.path.isfile(cache_path):
            with open(cache_path, "rb") as fh:
                return fh.read()
        raise


class LiveTVHandler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        # Mantener logs limpios; solo errores relevantes
        pass

    def send_cors_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Range, Origin, Content-Type, Accept")
        self.send_header("Access-Control-Expose-Headers", "Content-Length, Content-Range, Accept-Ranges, Content-Type")

    def get_public_origin(self) -> str:
        host = (self.headers.get("X-Forwarded-Host") or self.headers.get("Host") or "").split(",")[0].strip()
        if not host:
            return ""
        proto = (self.headers.get("X-Forwarded-Proto") or "").split(",")[0].strip().lower()
        if proto not in ("http", "https"):
            proto = "https" if os.environ.get("RENDER") or os.environ.get("RAILWAY_ENVIRONMENT") else "http"
        return f"{proto}://{host}"

    def send_json(self, status: int, payload: Dict[str, object]) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def send_error_text(self, status: int, message: str) -> None:
        body = message.encode("utf-8", errors="replace")
        self.send_response(status)
        self.send_cors_headers()
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.send_cors_headers()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_HEAD(self) -> None:
        self.do_GET()

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path == "/api/info":
            self.handle_api_info()
            return
        if path == "/api/playlist":
            self.handle_api_playlist(parsed.query)
            return
        if path == "/api/proxy" or path.startswith("/api/proxy/"):
            self.handle_api_proxy(parsed.query)
            return

        self.handle_static(path)

    def handle_api_info(self) -> None:
        lan_ip = get_lan_ip()
        port = self.server.server_port
        is_cloud = bool(os.environ.get("RENDER") or os.environ.get("RAILWAY_ENVIRONMENT"))
        self.send_json(
            200,
            {
                "mode": "cloud-python" if is_cloud else "local",
                "proxy": True,
                "supports_ip": True,
                "lan_ip": lan_ip,
                "port": port,
                "lan_url": self.get_public_origin() if is_cloud else f"http://{lan_ip}:{port}",
            },
        )

    def handle_api_playlist(self, query_str: str) -> None:
        qs = urllib.parse.parse_qs(query_str)
        target_url = (qs.get("url", [DEFAULT_PLAYLIST_URL])[0] or DEFAULT_PLAYLIST_URL).strip()
        force_refresh = qs.get("refresh", ["0"])[0] in ("1", "true", "yes")

        try:
            data = get_cached_playlist(target_url, force_refresh=force_refresh)
        except ValueError as exc:
            self.send_error_text(400, f"URL inválida: {exc}")
            return
        except Exception as exc:
            self.send_error_text(502, f"Error obteniendo playlist: {exc}")
            return

        accept_enc = self.headers.get("Accept-Encoding", "")
        use_gzip = "gzip" in accept_enc.lower()
        body = gzip.compress(data, compresslevel=6) if use_gzip else data

        self.send_response(200)
        self.send_cors_headers()
        self.send_header("Content-Type", "audio/x-mpegurl; charset=utf-8")
        if use_gzip:
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Vary", "Accept-Encoding")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def handle_api_proxy(self, query_str: str) -> None:
        qs = urllib.parse.parse_qs(query_str)
        target_url = (qs.get("url", [""])[0] or "").strip()
        ua = (qs.get("ua", [""])[0] or "").strip()
        ref = (qs.get("ref", [""])[0] or "").strip()

        if not target_url:
            self.send_error_text(400, "Falta parámetro url.")
            return

        try:
            validate_remote_url(target_url)
        except ValueError as exc:
            self.send_error_text(403, f"Destino bloqueado: {exc}")
            return

        req_headers: Dict[str, str] = {
            "User-Agent": ua or DEFAULT_UA,
            "Accept": "*/*",
        }
        if ref:
            req_headers["Referer"] = ref
        # iOS AVPlayer sondea las listas con "Range: bytes=0-1"; reenviarlo en un manifiesto devuelve
        # un fragmento de 2 bytes imposible de reescribir. Solo se reenvía Range para segmentos.
        target_path_lower = urllib.parse.urlparse(target_url).path.lower()
        target_is_manifest = target_path_lower.endswith(".m3u8") or target_path_lower.endswith(".m3u")
        if "Range" in self.headers and not target_is_manifest:
            req_headers["Range"] = self.headers["Range"]

        opener = build_opener(use_tolerant_ssl=True)

        def open_upstream(headers: Dict[str, str]):
            return opener.open(urllib.request.Request(target_url, headers=headers), timeout=14)

        try:
            resp = open_upstream(req_headers)
            # Si el Range cayó sobre un manifiesto (detectado por Content-Type), pedirlo completo
            if getattr(resp, "status", 200) == 206 and "mpegurl" in resp.headers.get("Content-Type", "").lower():
                resp.close()
                no_range = {k: v for k, v in req_headers.items() if k != "Range"}
                resp = open_upstream(no_range)
        except urllib.error.HTTPError as exc:
            self.send_error_text(exc.code if 400 <= exc.code < 600 else 502, f"Error upstream HTTP {exc.code}")
            return
        except Exception as exc:
            self.send_error_text(502, f"No se pudo conectar al stream: {exc}")
            return

        try:
            final_url = resp.geturl()
            status = getattr(resp, "status", 200) or 200
            content_type = resp.headers.get("Content-Type", "application/octet-stream")
            content_type_lower = content_type.lower()
            path_lower = urllib.parse.urlparse(final_url).path.lower()

            if self.command == "HEAD":
                is_manifest_head = target_is_manifest or "mpegurl" in content_type_lower
                self.send_response(200 if is_manifest_head else status)
                self.send_cors_headers()
                self.send_header(
                    "Content-Type",
                    "application/vnd.apple.mpegurl" if is_manifest_head else content_type,
                )
                if not is_manifest_head and resp.headers.get("Content-Length"):
                    self.send_header("Content-Length", resp.headers["Content-Length"])
                if not is_manifest_head and resp.headers.get("Accept-Ranges"):
                    self.send_header("Accept-Ranges", resp.headers["Accept-Ranges"])
                if is_manifest_head:
                    self.send_header("Content-Length", "0")
                self.end_headers()
                return

            first_chunk = resp.read(65536)
            stripped_head = first_chunk.lstrip(b"\xef\xbb\xbf \t\r\n")
            is_hls = (
                "mpegurl" in content_type_lower
                or path_lower.endswith(".m3u8")
                or path_lower.endswith(".m3u")
                or stripped_head.startswith(b"#EXTM3U")
            )

            if is_hls:
                chunks = [first_chunk]
                total_size = len(first_chunk)
                max_manifest_bytes = 10 * 1024 * 1024
                while total_size < max_manifest_bytes:
                    part = resp.read(65536)
                    if not part:
                        break
                    chunks.append(part)
                    total_size += len(part)
                raw_manifest = b"".join(chunks)
                text = raw_manifest.decode("utf-8", errors="replace")
                if text.lstrip("\ufeff \t\r\n").startswith("#EXTM3U"):
                    public_origin = self.get_public_origin() if (os.environ.get("RENDER") or os.environ.get("RAILWAY_ENVIRONMENT") or self.headers.get("X-Forwarded-Proto") == "https") else ""
                    rewritten = rewrite_hls_manifest(
                        text,
                        final_url,
                        ua=ua,
                        ref=ref,
                        public_origin=public_origin,
                    ).encode("utf-8")
                    self.send_response(200)
                    self.send_cors_headers()
                    self.send_header("Content-Type", "application/vnd.apple.mpegurl")
                    self.send_header("Cache-Control", "no-store")
                    self.send_header("Content-Length", str(len(rewritten)))
                    self.end_headers()
                    self.wfile.write(rewritten)
                    return
                # No era un manifiesto válido, enviar binario directo
                self.send_response(status)
                self.send_cors_headers()
                self.send_header("Content-Type", content_type)
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", str(len(raw_manifest)))
                self.end_headers()
                self.wfile.write(raw_manifest)
                return

            # Streaming binario (segmentos TS, MP4, M4S, AAC, claves AES, MPD)
            self.send_response(status)
            self.send_cors_headers()
            self.send_header("Content-Type", content_type)
            self.send_header("Cache-Control", "no-store")
            for hdr in ("Content-Length", "Content-Range", "Accept-Ranges"):
                val = resp.headers.get(hdr)
                if val:
                    self.send_header(hdr, val)
            if not resp.headers.get("Content-Length"):
                # Sin longitud conocida: cerrar la conexión para delimitar el cuerpo en HTTP/1.1
                self.send_header("Connection", "close")
                self.close_connection = True
            self.end_headers()

            if first_chunk:
                self.wfile.write(first_chunk)
            while True:
                chunk = resp.read(65536)
                if not chunk:
                    break
                self.wfile.write(chunk)
        except (BrokenPipeError, ConnectionResetError, TimeoutError, socket.timeout):
            pass
        except Exception:
            pass
        finally:
            try:
                resp.close()
            except Exception:
                pass

    def resolve_safe_static(self, url_path: str) -> Optional[str]:
        """Devuelve la ruta en disco únicamente si está en la lista blanca."""
        clean = urllib.parse.unquote(url_path)
        if clean == "/":
            rel = "index.html"
        else:
            rel = clean.lstrip("/")

        if "\x00" in rel or "\\" in rel:
            return None

        norm = posixpath.normpath(rel)
        if norm.startswith("..") or norm == "." or norm.startswith("/"):
            return None

        allowed = (norm in STATIC_FILES) or any(norm.startswith(prefix) for prefix in STATIC_PREFIXES)
        if not allowed:
            return None

        abs_path = os.path.realpath(os.path.join(BASE_DIR, norm))
        base_real = os.path.realpath(BASE_DIR)
        if not abs_path.startswith(base_real + os.sep):
            return None
        if not os.path.isfile(abs_path):
            return None
        return abs_path

    def handle_static(self, url_path: str) -> None:
        file_path = self.resolve_safe_static(url_path)
        if not file_path:
            self.send_error_text(404, "Archivo no encontrado.")
            return

        ext = os.path.splitext(file_path)[1].lower()
        mime = MIME_OVERRIDES.get(ext) or mimetypes.guess_type(file_path)[0] or "application/octet-stream"

        with open(file_path, "rb") as fh:
            data = fh.read()

        self.send_response(200)
        self.send_cors_headers()
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        if ext in (".html", ".js", ".css", ".webmanifest"):
            self.send_header("Cache-Control", "no-cache")
        else:
            self.send_header("Cache-Control", "public, max-age=86400")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)


class ReusableThreadingHTTPServer(http.server.ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True


def main() -> None:
    port = int(os.environ.get("PORT", "8765"))
    host = os.environ.get("HOST", "0.0.0.0")
    server = ReusableThreadingHTTPServer((host, port), LiveTVHandler)
    lan_ip = get_lan_ip()

    print("\n" + "=" * 54)
    print("  LiveTV — App IPTV estilo iPhone lista")
    print("=" * 54)
    print(f"  Mac / Local : http://localhost:{port}")
    print(f"  iPhone Wi-Fi: http://{lan_ip}:{port}")
    print("  Abre la URL en Safari (iPhone) -> Compartir ->")
    print("  'Añadir a pantalla de inicio'")
    print("=" * 54 + "\n", flush=True)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor detenido.")
        server.server_close()
        sys.exit(0)


if __name__ == "__main__":
    main()
