import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = __dirname;
const assetsRoot = path.resolve(repoRoot, 'assets');
const outDir = path.resolve(repoRoot, 'dist/android-web');
const ASSET_FOLDERS = ['sprites', 'boards', 'landmarks', 'icons', 'audio', 'ui', 'fonts'] as const;

const MIME_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function copyDirRecursive(srcDir: string, destDir: string): void {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    if (entry.isDirectory() && path.basename(srcDir) === 'audio' && entry.name === 'voice') continue;
    if (entry.isFile() && path.basename(srcDir) === 'audio' && entry.name.toLowerCase().endsWith('.wav')) continue;
    if (entry.isFile() && path.basename(srcDir) === 'fonts' && entry.name.toLowerCase().endsWith('.ttf')) continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function repoAssetsPlugin(): Plugin {
  return {
    name: 'batagor-slayer-android-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url ?? '';
        const cleanPath = rawUrl.split('?')[0];
        if (!cleanPath.startsWith('/assets/')) {
          next();
          return;
        }

        const relativeAssetPath = decodeURIComponent(cleanPath.slice('/assets/'.length));
        const resolved = path.resolve(assetsRoot, relativeAssetPath);

        if (
          !resolved.startsWith(assetsRoot + path.sep) ||
          !fs.existsSync(resolved) ||
          !fs.statSync(resolved).isFile()
        ) {
          res.statusCode = 404;
          res.end('Asset not found');
          return;
        }

        const ext = path.extname(resolved).toLowerCase();
        res.setHeader('Content-Type', MIME_TYPES[ext] ?? 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-cache');
        fs.createReadStream(resolved).pipe(res);
      });
    },
    closeBundle() {
      const targetAssets = path.join(outDir, 'assets');
      for (const folder of ASSET_FOLDERS) {
        const src = path.join(assetsRoot, folder);
        if (fs.existsSync(src)) {
          copyDirRecursive(src, path.join(targetAssets, folder));
        }
      }
    },
  };
}

export default defineConfig({
  root: path.resolve(repoRoot, 'android-web'),
  base: './',
  publicDir: false,
  plugins: [repoAssetsPlugin()],
  server: {
    port: 5174,
    fs: {
      allow: [repoRoot],
    },
  },
  build: {
    outDir,
    emptyOutDir: true,
    target: 'es2020',
  },
});
