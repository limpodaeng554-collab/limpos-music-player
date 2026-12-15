const VALID_TRACK_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_VERSION_PARAM_RE = /^[a-zA-Z0-9._-]{1,64}$/;
const ALLOWED_VERSION_PARAMS = ['v', 'cb', 't'];

const CRAWLER_UA_RE =
  /(whatsapp|facebookexternalhit|facebot|telegrambot|twitterbot|discordbot|slackbot|linkedinbot|pinterest|skypeuripreview|applebot|googlebot|bingbot|duckduckbot|yandexbot|vkshare|viber|line-poker|line\/|embedly|quora link preview|outbrain|bitlybot|ia_archiver|rogerbot|showyoubot|redditbot|curl\/|wget\/|python-requests|go-http-client|meta-externalagent)/i;

const DEFAULT_GITHUB_PAGES_URL =
  'https://limpodaeng554-collab.github.io/limpos-music-player/';
const DEFAULT_PROJECT_ID = 'gen-lang-client-0864172414';
const DEFAULT_DATABASE_ID =
  'ai-studio-limposmusicplaye-e1f21a74-b2e5-4d45-a10e-9ccafdaa25c9';
const DEFAULT_SITE_NAME = "LIMPO'S MUSIC PLAYER";
const DEFAULT_DESCRIPTION = "Dengarkan lagu ini di LIMPO'S MUSIC PLAYER";

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeBaseUrl(raw) {
  const trimmed = String(raw || '').trim() || DEFAULT_GITHUB_PAGES_URL;
  return trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
}

function extractTrackId(url) {
  const fromQuery = (
    url.searchParams.get('lagu') ||
    url.searchParams.get('track') ||
    url.searchParams.get('id') ||
    ''
  ).trim();
  if (VALID_TRACK_ID_RE.test(fromQuery)) {
    return fromQuery;
  }

  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length === 2 && (parts[0] === 's' || parts[0] === 'lagu' || parts[0] === 'track')) {
    const candidate = decodeURIComponent(parts[1]).trim();
    if (VALID_TRACK_ID_RE.test(candidate)) {
      return candidate;
    }
  }
  if (parts.length === 1 && parts[0] !== 'health' && parts[0] !== 'favicon.ico') {
    const candidate = decodeURIComponent(parts[0]).trim();
    if (VALID_TRACK_ID_RE.test(candidate)) {
      return candidate;
    }
  }
  return null;
}

function buildCanonicalShareUrl(url, basePath, trackId) {
  const canonical = new URL(`${url.origin}${basePath}`);
  if (trackId) {
    canonical.searchParams.set('lagu', trackId);
  }
  for (const key of ALLOWED_VERSION_PARAMS) {
    const rawVal = (url.searchParams.get(key) || '').trim();
    if (VALID_VERSION_PARAM_RE.test(rawVal)) {
      canonical.searchParams.set(key, rawVal);
    }
  }
  return canonical.toString();
}

function extractVersionCacheKey(url) {
  const pairs = [];
  for (const key of ALLOWED_VERSION_PARAMS) {
    const rawVal = (url.searchParams.get(key) || '').trim();
    if (VALID_VERSION_PARAM_RE.test(rawVal)) {
      pairs.push(`${key}=${rawVal}`);
    }
  }
  return pairs.join('&');
}

function isSocialCrawler(request, url) {
  if (url.searchParams.get('og_preview') === '1') {
    return true;
  }
  const ua = request.headers.get('user-agent') || '';
  if (!ua.trim()) {
    return true;
  }
  return CRAWLER_UA_RE.test(ua);
}

function readStringField(fields, key) {
  const field = fields && fields[key];
  if (field && typeof field.stringValue === 'string') {
    return field.stringValue.trim();
  }
  return '';
}

function optimizeOgCoverUrl(rawCover, githubPagesBaseUrl) {
  const trimmed = String(rawCover || '').trim();
  const fallback = `${githubPagesBaseUrl}pwa-512x512.png`;
  if (!trimmed) {
    return fallback;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    const safeHttps = trimmed.replace(/^http:\/\//i, 'https://');
    // Convert unsigned Cloudinary images to fast crawler-friendly JPEG (<= 1024px)
    const uploadMarker = '/image/upload/';
    if (
      safeHttps.includes('res.cloudinary.com/') &&
      safeHttps.includes(uploadMarker) &&
      !safeHttps.includes('/s--')
    ) {
      const idx = safeHttps.indexOf(uploadMarker);
      const prefix = safeHttps.slice(0, idx + uploadMarker.length);
      const rest = safeHttps.slice(idx + uploadMarker.length);
      if (rest) {
        const slashIdx = rest.indexOf('/');
        const firstSegment = slashIdx === -1 ? '' : rest.slice(0, slashIdx);
        const isTransformSegment =
          firstSegment &&
          !/^v\d+$/.test(firstSegment) &&
          /(^|,)(?:f|q|w|h|c|dpr|fl|e|g|ar)_/.test(firstSegment);

        const targetTransform = 'f_jpg,q_85,w_1024,h_1024,c_fill,g_auto';

        if (isTransformSegment) {
          if (
            /(?:^|,)f_jpg(?:,|$)/.test(firstSegment) &&
            /(?:^|,)w_1024(?:,|$)/.test(firstSegment) &&
            /(?:^|,)h_1024(?:,|$)/.test(firstSegment)
          ) {
            return safeHttps;
          }
          const cleaned = firstSegment
            .split(',')
            .filter((part) => part && !/^(?:f|q)_/.test(part))
            .join(',');
          const tail = rest.slice(slashIdx + 1);
          return cleaned
            ? `${prefix}${cleaned}/${targetTransform}/${tail}`
            : `${prefix}${targetTransform}/${tail}`;
        }

        return `${prefix}${targetTransform}/${rest}`;
      }
    }
    return safeHttps;
  }

  try {
    return new URL(trimmed.replace(/^\/+/, ''), githubPagesBaseUrl).toString();
  } catch {
    return fallback;
  }
}

async function fetchJsonWithEdgeCache(apiUrl, cacheTtlSeconds = 60, cacheVariantKey = '') {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const cacheKeyUrl = cacheVariantKey
    ? `${apiUrl}?_wv=${encodeURIComponent(cacheVariantKey)}`
    : apiUrl;
  const cacheReq = new Request(cacheKeyUrl, {method: 'GET'});

  if (cache) {
    const cached = await cache.match(cacheReq);
    if (cached) {
      if (!cached.ok) return null;
      return cached.json();
    }
  }

  const resp = await fetch(apiUrl, {
    method: 'GET',
    headers: {Accept: 'application/json'},
  });

  if (cache && resp.ok) {
    const toCache = new Response(resp.clone().body, {
      status: resp.status,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': `public, max-age=${cacheTtlSeconds}`,
      },
    });
    await cache.put(cacheReq, toCache);
  }

  if (!resp.ok) {
    return null;
  }
  return resp.json();
}

async function fetchPublicTrack(trackId, env, versionKey = '') {
  const projectId = env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID;
  const databaseId = env.FIRESTORE_DATABASE_ID || DEFAULT_DATABASE_ID;
  const docUrl =
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}` +
    `/databases/${encodeURIComponent(databaseId)}` +
    `/documents/catalog_tracks/${encodeURIComponent(trackId)}`;

  const docJson = await fetchJsonWithEdgeCache(docUrl, 15, versionKey);
  if (!docJson || !docJson.fields) {
    return null;
  }

  const visibility = readStringField(docJson.fields, 'visibility');
  if (visibility !== 'public') {
    return null;
  }

  const title = readStringField(docJson.fields, 'title');
  if (!title) {
    return null;
  }

  return {
    id: readStringField(docJson.fields, 'id') || trackId,
    title,
    artist: readStringField(docJson.fields, 'artist') || 'Artis Tidak Diketahui',
    album: readStringField(docJson.fields, 'album') || 'Single',
    cover: readStringField(docJson.fields, 'cover'),
  };
}

async function fetchSiteName(env) {
  const fallbackName = env.SITE_NAME || DEFAULT_SITE_NAME;
  const projectId = env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID;
  const databaseId = env.FIRESTORE_DATABASE_ID || DEFAULT_DATABASE_ID;
  const brandingUrl =
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}` +
    `/databases/${encodeURIComponent(databaseId)}` +
    `/documents/site_settings/branding`;

  try {
    const brandingJson = await fetchJsonWithEdgeCache(brandingUrl, 30);
    const customName = readStringField(brandingJson && brandingJson.fields, 'siteName');
    return customName || fallbackName;
  } catch {
    return fallbackName;
  }
}

function inferImageMimeType(imageUrl) {
  const lower = String(imageUrl || '').toLowerCase();
  if (/(?:\/|,)f_jpg(?:,|\/|$)/.test(lower) || /\.jpe?g(?:[?#]|$)/.test(lower)) {
    return 'image/jpeg';
  }
  if (/\.png(?:[?#]|$)/.test(lower)) {
    return 'image/png';
  }
  if (/\.webp(?:[?#]|$)/.test(lower)) {
    return 'image/webp';
  }
  return 'image/jpeg';
}

const KNOWN_SQUARE_1024_COVERS = [
  '/covers/senja-elektrik.jpg',
  '/covers/akustik-sunyi.jpg',
  '/covers/frekuensi-langit.jpg',
  '/covers/gema-nusantara.jpg',
  '/covers/harmoni-malam.jpg',
];

function inferKnownImageDimensions(imageUrl) {
  const raw = String(imageUrl || '').toLowerCase();
  const lower = raw.split(/[?#]/)[0];
  if (
    raw.includes('res.cloudinary.com/') &&
    raw.includes('w_1024,h_1024,c_fill')
  ) {
    return {width: '1024', height: '1024'};
  }
  if (lower.endsWith('/pwa-512x512.png')) {
    return {width: '512', height: '512'};
  }
  if (lower.endsWith('/covers/hero-studio.jpg')) {
    return {width: '1376', height: '768'};
  }
  if (KNOWN_SQUARE_1024_COVERS.some((suffix) => lower.endsWith(suffix))) {
    return {width: '1024', height: '1024'};
  }
  // Do not declare width/height when actual dimensions cannot be guaranteed
  return null;
}

export function renderOpenGraphHtml({
  siteName,
  ogType,
  ogTitle,
  ogDescription,
  ogImage,
  ogUrl,
  targetAppUrl,
  githubPagesBaseUrl,
  track,
}) {
  const safeSiteName = escapeHtml(siteName);
  const safeType = escapeHtml(ogType);
  const safeTitle = escapeHtml(ogTitle);
  const safeDesc = escapeHtml(ogDescription);
  const safeImage = escapeHtml(ogImage);
  const safeImageType = escapeHtml(inferImageMimeType(ogImage));
  const dimensions = inferKnownImageDimensions(ogImage);
  const dimensionMetaTags = dimensions
    ? `\n    <meta property="og:image:width" content="${dimensions.width}" />\n    <meta property="og:image:height" content="${dimensions.height}" />`
    : '';
  const safeUrl = escapeHtml(ogUrl);
  const safeTarget = escapeHtml(targetAppUrl);
  const safeAssetsBase = escapeHtml(normalizeBaseUrl(githubPagesBaseUrl));
  const safeImageAlt = escapeHtml(
    track ? `Cover ${track.title} — ${track.artist}` : siteName,
  );
  const pageTitle = track
    ? `${safeTitle} | ${safeSiteName}`
    : safeSiteName;

  return `<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${pageTitle}</title>
    <meta name="description" content="${safeDesc}" />
    <link rel="icon" type="image/svg+xml" href="${safeAssetsBase}icon.svg" />
    <link rel="icon" type="image/png" sizes="192x192" href="${safeAssetsBase}pwa-192x192.png" />
    <link rel="apple-touch-icon" href="${safeAssetsBase}apple-touch-icon.png" />
    <meta property="og:site_name" content="${safeSiteName}" />
    <meta property="og:type" content="${safeType}" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:url" content="${safeUrl}" />
    <meta property="og:image" content="${safeImage}" />
    <meta property="og:image:secure_url" content="${safeImage}" />
    <meta property="og:image:type" content="${safeImageType}" />${dimensionMetaTags}
    <meta property="og:image:alt" content="${safeImageAlt}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${safeImage}" />
    <meta name="twitter:image:alt" content="${safeImageAlt}" />
    <link rel="canonical" href="${safeUrl}" />
  </head>
  <body style="background:#09090B;color:#F4F4F5;font-family:system-ui,-apple-system,sans-serif;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px;">
    <main style="max-width:420px;width:100%;background:#111116;border:1px solid rgba(255,255,255,0.1);border-radius:16px;overflow:hidden;">
      <img src="${safeImage}" alt="${safeImageAlt}" style="width:100%;aspect-ratio:1/1;object-fit:cover;display:block;" />
      <div style="padding:20px;">
        <p style="margin:0 0 6px;font-size:12px;color:#A78BFA;font-weight:600;">${safeSiteName}</p>
        <h1 style="margin:0 0 8px;font-size:20px;line-height:1.3;color:#FFFFFF;">${safeTitle}</h1>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.5;color:#A1A1AA;">${safeDesc}</p>
        <a href="${safeTarget}" style="display:inline-block;background:#7C3AED;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:10px;">Putar di ${safeSiteName}</a>
      </div>
    </main>
  </body>
</html>`;
}

export async function handleShareRequest(request, env = {}) {
  const url = new URL(request.url);
  if (url.pathname === '/health') {
    return new Response(
      JSON.stringify({ok: true, service: 'limpos-music-share'}),
      {
        status: 200,
        headers: {'Content-Type': 'application/json; charset=utf-8'},
      },
    );
  }

  const githubPagesBaseUrl = normalizeBaseUrl(env.GITHUB_PAGES_URL);

  if (url.pathname === '/robots.txt') {
    return new Response('User-agent: *\nAllow: /\n', {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  }
  if (url.pathname === '/favicon.ico') {
    return Response.redirect(`${githubPagesBaseUrl}pwa-192x192.png`, 302);
  }
  if (url.pathname === '/icon.svg') {
    return Response.redirect(`${githubPagesBaseUrl}icon.svg`, 302);
  }

  const trackId = extractTrackId(url);
  const targetAppUrl = trackId
    ? `${githubPagesBaseUrl}?lagu=${encodeURIComponent(trackId)}`
    : githubPagesBaseUrl;

  if (!isSocialCrawler(request, url)) {
    return new Response(null, {
      status: 302,
      headers: {
        Location: targetAppUrl,
        'Cache-Control': 'no-store',
        Vary: 'User-Agent',
      },
    });
  }

  const versionCacheKey = extractVersionCacheKey(url);
  const [siteName, track] = await Promise.all([
    fetchSiteName(env),
    trackId ? fetchPublicTrack(trackId, env, versionCacheKey) : Promise.resolve(null),
  ]);

  const baseDesc = env.DEFAULT_DESCRIPTION || DEFAULT_DESCRIPTION;
  const ogTitle = track ? `${track.title} — ${track.artist}` : siteName;
  const ogDescription = track
    ? `${baseDesc} · ${track.title} oleh ${track.artist}`
    : baseDesc;
  const ogImage = optimizeOgCoverUrl(track && track.cover, githubPagesBaseUrl);
  const basePath = url.pathname === '/' ? '/' : url.pathname;
  const canonicalShareUrl = buildCanonicalShareUrl(url, basePath, trackId);

  const html = renderOpenGraphHtml({
    siteName,
    ogType: track ? 'music.song' : 'website',
    ogTitle,
    ogDescription,
    ogImage,
    ogUrl: canonicalShareUrl,
    targetAppUrl,
    githubPagesBaseUrl,
    track,
  });

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=20, s-maxage=20',
      Vary: 'User-Agent',
    },
  });
}

export default {
  async fetch(request, env) {
    return handleShareRequest(request, env);
  },
};
