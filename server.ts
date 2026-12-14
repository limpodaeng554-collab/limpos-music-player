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

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Vary', 'Origin');
    const originHeader = req.headers.origin;
    if (originHeader) {
      const normalizedOrigin = originHeader.trim().replace(/\/+$/, '');
      if (!ALLOWED_ORIGINS.has(normalizedOrigin)) {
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
    const distDir = path.resolve(ROOT_DIR, 'dist');
    const distIndex = path.join(distDir, 'index.html');
    if (fs.existsSync(distIndex)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(distIndex);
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
