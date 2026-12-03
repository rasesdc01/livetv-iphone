const DEFAULT_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

const MAX_TEXT_MANIFEST_BYTES = 2 * 1024 * 1024;
const URI_ATTR_RE = /(URI=)"([^"]+)"/g;

function corsHeaders(extra = {}) {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Range, Origin, Accept, Content-Type',
    'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges, Content-Type',
    'Access-Control-Max-Age': '86400',
    ...extra,
  };
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: corsHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    }),
  });
}

function parseIpv4(host) {
  const parts = host.split('.');
  if (parts.length !== 4) return null;
  const nums = [];
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    nums.push(n);
  }
  return nums;
}

function isForbiddenIpv4(octets) {
  const [a, b] = octets;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
  if (a >= 224) return true; // 224.0.0.0/4 multicast & 240.0.0.0/4 reserved
  return false;
}

/**
 * Checks whether a hostname or IP literal targets a forbidden local/private network.
 */
export function isForbiddenHost(rawHost) {
  if (!rawHost) return true;
  let host = String(rawHost).trim().toLowerCase().replace(/\.+$/, '');
  if (host.startsWith('[') && host.endsWith(']')) {
    host = host.slice(1, -1);
  }
  if (!host) return true;

  if (host === 'localhost' || host === 'localhost.localdomain' || host.endsWith('.local')) {
    return true;
  }

  const ipv4 = parseIpv4(host);
  if (ipv4) {
    return isForbiddenIpv4(ipv4);
  }

  // IPv6 literals (including IPv4-mapped ::ffff:a.b.c.d or hex ::ffff:7f00:1)
  if (host.includes(':')) {
    const clean = host.split('%')[0];
    if (clean === '::' || clean === '::1' || clean === '0:0:0:0:0:0:0:1' || clean === '0:0:0:0:0:0:0:0') {
      return true;
    }
    if (clean.startsWith('fe80:') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true; // fe80::/10 link-local
    }
    if (clean.startsWith('fc') || clean.startsWith('fd')) {
      return true; // fc00::/7 unique local
    }
    if (clean.startsWith('ff')) {
      return true; // ff00::/8 multicast
    }
    if (clean.startsWith('::ffff:')) {
      const mapped = clean.slice(7);
      const mappedIpv4 = parseIpv4(mapped);
      if (mappedIpv4) return isForbiddenIpv4(mappedIpv4);
      // Hex form e.g. ::ffff:7f00:0001
      const hexParts = mapped.split(':');
      if (hexParts.length === 2 && /^[0-9a-f]{1,4}$/.test(hexParts[0]) && /^[0-9a-f]{1,4}$/.test(hexParts[1])) {
        const hi = parseInt(hexParts[0], 16);
        const lo = parseInt(hexParts[1], 16);
        return isForbiddenIpv4([(hi >> 8) & 0xff, hi & 0xff, (lo >> 8) & 0xff, lo & 0xff]);
      }
      return true;
    }
  }

  return false;
}

function validateRemoteUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('URL inválida.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Esquema no permitido; solo http o https.');
  }
  if (isForbiddenHost(parsed.hostname)) {
    throw new Error('Destino hacia red local o privada bloqueado.');
  }
  return parsed;
}

const ALLOWED_MEDIA_EXT_RE = /\.(m3u8|m3u|ts|m4s|mp4|aac|mp3|key|vtt|mpd)$/i;

function extractMediaExt(targetUrl) {
  try {
    const m = new URL(targetUrl).pathname.match(ALLOWED_MEDIA_EXT_RE);
    return m ? `.${m[1].toLowerCase()}` : '';
  } catch {
    return '';
  }
}

function buildWorkerProxyUrl(workerOrigin, targetUrl, ua = '', ref = '') {
  const params = new URLSearchParams();
  params.set('url', targetUrl);
  if (ua) params.set('ua', ua);
  if (ref) params.set('ref', ref);
  const ext = extractMediaExt(targetUrl);
  const suffix = ext ? `/stream${ext}` : '';
  return `${workerOrigin}/api/proxy${suffix}?${params.toString()}`;
}

/**
 * Rewrites relative/absolute segment, variant, key, map, and media URIs in an HLS manifest
 * to absolute HTTPS Worker proxy URLs.
 */
export function rewriteHlsManifest(text, baseUrl, workerOrigin, ua = '', ref = '') {
  const outLines = [];
  const lines = String(text || '').split(/\r?\n/);
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      outLines.push('');
      continue;
    }
    if (trimmed.startsWith('#')) {
      if (rawLine.includes('URI="')) {
        const replaced = rawLine.replace(URI_ATTR_RE, (_m, prefix, relUri) => {
          const absUri = new URL(relUri, baseUrl).toString();
          return `${prefix}"${buildWorkerProxyUrl(workerOrigin, absUri, ua, ref)}"`;
        });
        outLines.push(replaced);
      } else {
        outLines.push(rawLine);
      }
    } else {
      const absUri = new URL(trimmed, baseUrl).toString();
      outLines.push(buildWorkerProxyUrl(workerOrigin, absUri, ua, ref));
    }
  }
  return outLines.join('\n') + '\n';
}

function buildUpstreamHeaders(request, ua, ref, allowRange = true) {
  const headers = new Headers();
  headers.set('User-Agent', ua || DEFAULT_UA);
  headers.set('Accept', '*/*');

  if (ref) {
    headers.set('Referer', ref);
    try {
      const refUrl = new URL(ref);
      headers.set('Origin', refUrl.origin);
    } catch {
      // Ignore malformed Origin derivation if Referer is non-standard
    }
  }

  // iOS AVPlayer probes playlists with "Range: bytes=0-1". Forwarding that for a manifest
  // returns a 2-byte fragment that cannot be rewritten, so only forward Range for media segments.
  const range = request.headers.get('Range');
  if (range && allowRange) {
    headers.set('Range', range);
  }

  return headers;
}

function pathLooksLikeManifest(raw) {
  try {
    const p = new URL(raw).pathname.toLowerCase();
    return p.endsWith('.m3u8') || p.endsWith('.m3u');
  } catch {
    return false;
  }
}

function looksLikeManifest(targetUrl, finalUrl, contentType, contentLengthHeader) {
  const checkPath = (raw) => {
    try {
      const p = new URL(raw).pathname.toLowerCase();
      return p.endsWith('.m3u8') || p.endsWith('.m3u');
    } catch {
      return false;
    }
  };

  if (checkPath(finalUrl) || checkPath(targetUrl)) {
    return true;
  }

  const ct = (contentType || '').toLowerCase();
  if (ct.includes('mpegurl') || ct.includes('m3u')) {
    return true;
  }

  if (ct.startsWith('text/plain')) {
    if (!contentLengthHeader) return true;
    const len = Number(contentLengthHeader);
    return Number.isFinite(len) && len <= MAX_TEXT_MANIFEST_BYTES;
  }

  return false;
}

async function handlePlaylist(request, reqUrl) {
  const rawTarget = reqUrl.searchParams.get('url');
  if (!rawTarget) {
    return jsonResponse({ error: 'Falta el parámetro url.' }, 400);
  }

  let targetParsed;
  try {
    targetParsed = validateRemoteUrl(rawTarget);
  } catch (err) {
    return jsonResponse({ error: err.message }, 403);
  }

  let upstreamResp;
  try {
    upstreamResp = await fetch(targetParsed.toString(), {
      method: 'GET',
      headers: {
        'User-Agent': DEFAULT_UA,
        Accept: '*/*',
      },
      redirect: 'follow',
    });
  } catch (err) {
    return jsonResponse({ error: `No se pudo descargar la lista: ${err.message}` }, 502);
  }

  const finalUrl = upstreamResp.url || targetParsed.toString();
  try {
    validateRemoteUrl(finalUrl);
  } catch (err) {
    return jsonResponse({ error: err.message }, 403);
  }

  return new Response(upstreamResp.body, {
    status: upstreamResp.status,
    headers: corsHeaders({
      'Content-Type': 'application/x-mpegurl; charset=utf-8',
      'Cache-Control': 'no-store',
    }),
  });
}

async function handleProxy(request, reqUrl) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return jsonResponse({ error: 'Método no permitido.' }, 405);
  }

  const rawTarget = reqUrl.searchParams.get('url');
  if (!rawTarget) {
    return jsonResponse({ error: 'Falta el parámetro url.' }, 400);
  }

  let targetParsed;
  try {
    targetParsed = validateRemoteUrl(rawTarget);
  } catch (err) {
    return jsonResponse({ error: err.message }, 403);
  }

  const ua = reqUrl.searchParams.get('ua') || '';
  const ref = reqUrl.searchParams.get('ref') || '';
  const targetUrl = targetParsed.toString();
  const targetIsManifest = pathLooksLikeManifest(targetUrl);

  const doFetch = (allowRange, method) =>
    fetch(targetUrl, {
      method,
      headers: buildUpstreamHeaders(request, ua, ref, allowRange),
      redirect: 'follow',
    });

  let upstreamResp;
  try {
    // Manifests are always fetched in full (GET, no Range) so they can be rewritten.
    upstreamResp = await doFetch(!targetIsManifest, targetIsManifest ? 'GET' : request.method);
  } catch (err) {
    return jsonResponse({ error: `Error al conectar con el stream: ${err.message}` }, 502);
  }

  let finalUrl = upstreamResp.url || targetUrl;
  try {
    validateRemoteUrl(finalUrl);
  } catch (err) {
    return jsonResponse({ error: err.message }, 403);
  }

  let contentType = upstreamResp.headers.get('Content-Type') || 'application/octet-stream';
  let contentLength = upstreamResp.headers.get('Content-Length');
  let isManifest = upstreamResp.ok && looksLikeManifest(targetUrl, finalUrl, contentType, contentLength);

  // If a forwarded Range turned out to hit a manifest (detected via Content-Type), refetch it in full.
  if (isManifest && (upstreamResp.status === 206 || request.method === 'HEAD') && !targetIsManifest) {
    try {
      upstreamResp = await doFetch(false, 'GET');
      finalUrl = upstreamResp.url || targetUrl;
      validateRemoteUrl(finalUrl);
      contentType = upstreamResp.headers.get('Content-Type') || contentType;
      contentLength = upstreamResp.headers.get('Content-Length');
      isManifest = upstreamResp.ok;
    } catch (err) {
      return jsonResponse({ error: `Error al conectar con el stream: ${err.message}` }, 502);
    }
  }

  if (isManifest) {
    const text = await upstreamResp.text();
    const stripped = text.replace(/^\uFEFF/, '').trimStart();
    if (stripped.startsWith('#EXTM3U')) {
      const workerOrigin = reqUrl.origin;
      const rewritten = rewriteHlsManifest(text, finalUrl, workerOrigin, ua, ref);
      return new Response(request.method === 'HEAD' ? null : rewritten, {
        status: 200,
        headers: corsHeaders({
          'Content-Type': 'application/vnd.apple.mpegurl',
          'Cache-Control': 'no-store',
        }),
      });
    }

    return new Response(request.method === 'HEAD' ? null : text, {
      status: upstreamResp.status === 206 ? 200 : upstreamResp.status,
      headers: corsHeaders({
        'Content-Type': contentType,
        'Cache-Control': 'no-store',
      }),
    });
  }

  const passthroughHeaders = corsHeaders({
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
  });
  for (const hdr of ['Content-Length', 'Content-Range', 'Accept-Ranges']) {
    const val = upstreamResp.headers.get(hdr);
    if (val) passthroughHeaders[hdr] = val;
  }

  return new Response(request.method === 'HEAD' ? null : upstreamResp.body, {
    status: upstreamResp.status,
    headers: passthroughHeaders,
  });
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(),
      });
    }

    const reqUrl = new URL(request.url);
    const pathname = reqUrl.pathname;

    if (pathname === '/' || pathname === '/api/info') {
      return jsonResponse({
        proxy: true,
        mode: 'cloudflare-worker',
        version: 1,
      });
    }

    if (pathname === '/api/playlist') {
      return handlePlaylist(request, reqUrl);
    }

    if (pathname === '/api/proxy' || pathname.startsWith('/api/proxy/')) {
      return handleProxy(request, reqUrl);
    }

    return jsonResponse({ error: 'Ruta no encontrada.' }, 404);
  },
};
