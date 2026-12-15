import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express, {NextFunction, Request, Response} from 'express';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();

const OFFICIAL_GITHUB_PAGES_ORIGIN = 'https://limpodaeng554-collab.github.io';
const ALLOWED_ORIGINS = new Set<string>([
  OFFICIAL_GITHUB_PAGES_ORIGIN,
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

interface FirebaseConfigLite {
  projectId?: string;
  firestoreDatabaseId?: string;
}

interface ShareTrackMeta {
  id: string;
  title: string;
  artist: string;
  album: string;
  cover: string;
}

const VALID_TRACK_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const TRACK_META_CACHE = new Map<string, {expiresAt: number; data: ShareTrackMeta | null}>();
const CACHE_TTL_MS = 5 * 60 * 1000;

function loadFirebaseConfig(): FirebaseConfigLite {
  const candidates = [
    path.resolve(ROOT_DIR, 'firebase-applet-config.json'),
    path.resolve(path.dirname(new URL(import.meta.url).pathname), '../firebase-applet-config.json'),
  ];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(raw) as FirebaseConfigLite;
      }
    } catch {
      // ignore invalid config read
    }
  }
  return {};
}

const FIREBASE_CONFIG = loadFirebaseConfig();

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getRequestOrigin(req: Request): string {
  const envUrl = process.env.APP_URL?.trim().replace(/\/+$/, '');
  const forwardedProto = (req.headers['x-forwarded-proto'] || '').toString().split(',')[0].trim();
  const forwardedHost = (req.headers['x-forwarded-host'] || req.headers.host || '')
    .toString()
    .split(',')[0]
    .trim();

  if (forwardedHost) {
    const proto = forwardedProto || (forwardedHost.startsWith('localhost') || forwardedHost.startsWith('127.0.0.1') ? 'http' : 'https');
    return `${proto}://${forwardedHost}`;
  }
  return envUrl || `http://localhost:${PORT}`;
}

function resolveShareCoverUrl(rawCover: string, origin: string): string {
  const trimmed = rawCover.trim();
  if (!trimmed) {
    return `${origin}/pwa-512x512.png`;
  }
  let absoluteUrl = trimmed;
  if (!/^https?:\/\//i.test(trimmed)) {
    const normalized = trimmed.replace(/^\/+/, '');
    absoluteUrl = `${origin}/${normalized}`;
  }
  // Ensure WhatsApp/Telegram crawlers receive a highly compatible JPEG preview for Cloudinary covers
  if (
    /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(absoluteUrl) &&
    !absoluteUrl.includes('/s--') &&
    !absoluteUrl.includes('/f_jpg')
  ) {
    absoluteUrl = absoluteUrl.replace(
      '/image/upload/',
      '/image/upload/f_jpg,q_auto,w_1200,c_limit/',
    );
  }
  return absoluteUrl;
}

function readLocalCatalogTrack(trackId: string): ShareTrackMeta | null {
  const candidates = [
    path.resolve(ROOT_DIR, 'dist', 'music.json'),
    path.resolve(ROOT_DIR, 'public', 'music.json'),
  ];
  for (const filePath of candidates) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
        tracks?: Array<Record<string, unknown>>;
      };
      const found = parsed.tracks?.find((t) => t && t.id === trackId);
      if (found && typeof found.title === 'string') {
        return {
          id: trackId,
          title: found.title,
          artist: typeof found.artist === 'string' ? found.artist : 'Artis Tidak Diketahui',
          album: typeof found.album === 'string' ? found.album : 'Single',
          cover: typeof found.cover === 'string' ? found.cover : '',
        };
      }
    } catch {
      // ignore fallback read errors
    }
  }
  return null;
}

async function fetchTrackPreviewMetadata(trackId: string): Promise<ShareTrackMeta | null> {
  if (!VALID_TRACK_ID_RE.test(trackId)) {
    return null;
  }

  const cached = TRACK_META_CACHE.get(trackId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  let resolved: ShareTrackMeta | null = null;
  const projectId = FIREBASE_CONFIG.projectId;
  const databaseId = FIREBASE_CONFIG.firestoreDatabaseId || '(default)';

  if (projectId) {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId,
    )}/databases/${encodeURIComponent(databaseId)}/documents/catalog_tracks/${encodeURIComponent(
      trackId,
    )}`;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const response = await fetch(endpoint, {signal: controller.signal});
      clearTimeout(timer);

      if (response.ok) {
        const docJson = (await response.json()) as {
          fields?: Record<string, {stringValue?: string}>;
        };
        const fields = docJson.fields;
        if (fields && fields.visibility?.stringValue === 'public' && fields.title?.stringValue) {
          resolved = {
            id: trackId,
            title: fields.title.stringValue,
            artist: fields.artist?.stringValue || 'Artis Tidak Diketahui',
            album: fields.album?.stringValue || 'Single',
            cover: fields.cover?.stringValue || '',
          };
        }
      }
    } catch {
      // Fall back to local catalog if network/timeout occurs
    }
  }

  if (!resolved) {
    resolved = readLocalCatalogTrack(trackId);
  }

  TRACK_META_CACHE.set(trackId, {
    expiresAt: Date.now() + (resolved ? CACHE_TTL_MS : 30_000),
    data: resolved,
  });

  return resolved;
}

function replaceMetaTag(html: string, attrName: string, attrValue: string, newContent: string): string {
  const escapedContent = escapeHtmlAttr(newContent);
  const regex = new RegExp(
    `(<meta\\s+[^>]*${attrName}=["']${attrValue}["'][^>]*content=["'])([^"']*)(["'][^>]*>)`,
    'i',
  );
  if (regex.test(html)) {
    return html.replace(regex, `$1${escapedContent}$3`);
  }
  const reverseRegex = new RegExp(
    `(<meta\\s+[^>]*content=["'])([^"']*)(["'][^>]*${attrName}=["']${attrValue}["'][^>]*>)`,
    'i',
  );
  if (reverseRegex.test(html)) {
    return html.replace(reverseRegex, `$1${escapedContent}$3`);
  }
  return html.replace(
    '</head>',
    `  <meta ${attrName}="${attrValue}" content="${escapedContent}" />\n  </head>`,
  );
}

function injectOpenGraphMetadata(html: string, req: Request, track: ShareTrackMeta | null): string {
  const origin = getRequestOrigin(req);
  const pageUrl = `${origin}${req.originalUrl}`;

  let result = html;

  if (track) {
    const title = `${track.title} — ${track.artist} | LIMPO'S MUSIC PLAYER`;
    const ogTitle = `${track.title} — ${track.artist}`;
    const description = `Dengarkan "${track.title}" oleh ${track.artist} (${track.album}) di LIMPO'S MUSIC PLAYER.`;
    const coverUrl = resolveShareCoverUrl(track.cover, origin);

    result = result.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(title)}</title>`);
    result = replaceMetaTag(result, 'name', 'description', description);
    result = replaceMetaTag(result, 'property', 'og:type', 'music.song');
    result = replaceMetaTag(result, 'property', 'og:title', ogTitle);
    result = replaceMetaTag(result, 'property', 'og:description', description);
    result = replaceMetaTag(result, 'property', 'og:url', pageUrl);
    result = replaceMetaTag(result, 'property', 'og:image', coverUrl);
    result = replaceMetaTag(result, 'property', 'og:image:secure_url', coverUrl);
    result = replaceMetaTag(
      result,
      'property',
      'og:image:alt',
      `Sampul lagu ${track.title} oleh ${track.artist}`,
    );
    result = replaceMetaTag(result, 'name', 'twitter:card', 'summary_large_image');
    result = replaceMetaTag(result, 'name', 'twitter:title', ogTitle);
    result = replaceMetaTag(result, 'name', 'twitter:description', description);
    result = replaceMetaTag(result, 'name', 'twitter:image', coverUrl);
  } else {
    result = replaceMetaTag(result, 'property', 'og:url', pageUrl);
    result = replaceMetaTag(result, 'property', 'og:image', `${origin}/pwa-512x512.png`);
    result = replaceMetaTag(result, 'name', 'twitter:image', `${origin}/pwa-512x512.png`);
  }

  return result;
}

function getRequestedTrackId(req: Request): string | null {
  const raw = req.query.lagu ?? req.query.track;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return VALID_TRACK_ID_RE.test(trimmed) ? trimmed : null;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Vary', 'Origin');
    const originHeader = req.headers.origin;
    if (originHeader) {
      const normalizedOrigin = originHeader.trim().replace(/\/+$/, '');
      let isSameOrigin = false;
      try {
        const originHost = new URL(normalizedOrigin).host;
        const reqHost = (req.headers['x-forwarded-host'] || req.headers.host || '')
          .toString()
          .split(',')[0]
          .trim();
        isSameOrigin = Boolean(reqHost && originHost === reqHost);
      } catch {
        isSameOrigin = false;
      }
      if (!isSameOrigin && !ALLOWED_ORIGINS.has(normalizedOrigin)) {
        res.status(403).json({
          error: 'Origin tidak diizinkan oleh kebijakan CORS server.',
        });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', normalizedOrigin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Accept');
      res.setHeader('Access-Control-Max-Age', '86400');
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      mode: 'github-pages-unsigned-upload',
      service: "LIMPO'S MUSIC PLAYER",
      cloudinaryBackendEndpointsEnabled: false,
      timestamp: new Date().toISOString(),
    });
  });

  // Backend Cloudinary quota check & auto-delete are intentionally disabled in GitHub Pages Unsigned Upload architecture
  app.all('/api/cloudinary/*', (_req: Request, res: Response) => {
    res.status(410).json({
      ok: false,
      disabled: true,
      message:
        'Mode GitHub Pages + Cloudinary Unsigned Upload aktif. Pemantauan kuota dan penghapusan file Cloudinary dilakukan manual melalui Dashboard Cloudinary tanpa API Secret.',
    });
  });

  // Vite middleware in dev; static dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Inject dynamic OpenGraph track cover & metadata when ?lagu=... or ?track=... is requested
    app.get('*', async (req: Request, res: Response, next: NextFunction) => {
      const trackId = getRequestedTrackId(req);
      const acceptsHtml = req.headers.accept?.includes('text/html') || Boolean(trackId);
      if (
        !trackId ||
        !acceptsHtml ||
        req.path.startsWith('/api') ||
        req.path.startsWith('/@') ||
        req.path.startsWith('/src/') ||
        req.path.includes('.')
      ) {
        next();
        return;
      }

      try {
        const rawHtml = fs.readFileSync(path.resolve(ROOT_DIR, 'index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const trackMeta = await fetchTrackPreviewMetadata(trackId);
        const finalHtml = injectOpenGraphMetadata(transformed, req, trackMeta);
        res.status(200).set({'Content-Type': 'text/html'}).send(finalHtml);
      } catch {
        next();
      }
    });

    // HMR is disabled in preview; provide Vite client style/hot helpers without opening a WebSocket
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  if (typeof document === 'undefined') return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  if (typeof document === 'undefined') return;
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const {search, hash} = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
export const ErrorOverlay =
  typeof HTMLElement !== 'undefined' ? class extends HTMLElement {} : class {};
`);
    });

    app.use(vite.middlewares);
  } else {
    const candidateDistDirs = [
      path.resolve(ROOT_DIR, 'dist'),
      path.resolve(path.dirname(new URL(import.meta.url).pathname), '../dist'),
    ];
    const distDir =
      candidateDistDirs.find((dir) => fs.existsSync(path.join(dir, 'index.html'))) ||
      candidateDistDirs[0];
    const distIndex = path.join(distDir, 'index.html');

    if (fs.existsSync(distIndex)) {
      const baseIndexHtml = fs.readFileSync(distIndex, 'utf8');
      app.use(express.static(distDir, {index: false}));
      app.get('*', async (req: Request, res: Response) => {
        try {
          const trackId = getRequestedTrackId(req);
          const trackMeta = trackId ? await fetchTrackPreviewMetadata(trackId) : null;
          const html = injectOpenGraphMetadata(baseIndexHtml, req, trackMeta);
          res.status(200).set({'Content-Type': 'text/html'}).send(html);
        } catch {
          res.sendFile(distIndex);
        }
      });
    } else {
      app.get('/', (_req: Request, res: Response) => {
        res.json({ok: true, service: "LIMPO'S MUSIC PLAYER"});
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LIMPO'S MUSIC PLAYER server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
