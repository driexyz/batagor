import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const outDir = path.join(repoRoot, 'dist', 'ttmg');
const configPath = path.join(repoRoot, 'tiktok.config.json');
const entryPath = path.join(repoRoot, 'src', 'entries', 'ttmg-entry.ts');

const ASSET_SUBDIRS = ['sprites', 'boards', 'landmarks', 'icons', 'audio', 'ui', 'fonts'];

function copyDirRecursive(srcDir, destDir) {
  let fileCount = 0;
  let totalBytes = 0;
  if (!fs.existsSync(srcDir)) {
    return { fileCount, totalBytes };
  }
  fs.mkdirSync(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    if (entry.isDirectory() && path.basename(srcDir) === 'audio' && entry.name === 'voice') continue;
    if (entry.isFile() && path.basename(srcDir) === 'audio' && entry.name.toLowerCase().endsWith('.wav')) continue;
    if (entry.isFile() && path.basename(srcDir) === 'fonts' && entry.name.toLowerCase().endsWith('.woff2')) continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      const sub = copyDirRecursive(srcPath, destPath);
      fileCount += sub.fileCount;
      totalBytes += sub.totalBytes;
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
      const stat = fs.statSync(srcPath);
      fileCount += 1;
      totalBytes += stat.size;
    }
  }
  return { fileCount, totalBytes };
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function main() {
  if (!fs.existsSync(configPath)) {
    throw new Error(`Missing tiktok.config.json at ${configPath}`);
  }
  if (!fs.existsSync(entryPath)) {
    throw new Error(`Missing entry point at ${entryPath}`);
  }

  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const gameJsOut = path.join(outDir, 'game.js');
  await esbuild.build({
    entryPoints: [entryPath],
    outfile: gameJsOut,
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2019'],
    minify: true,
    sourcemap: false,
    legalComments: 'none',
    logLevel: 'info',
  });

  const gameJson = {
    deviceOrientation: config.orientation ?? 'portrait',
  };
  fs.writeFileSync(
    path.join(outDir, 'game.json'),
    `${JSON.stringify(gameJson, null, 2)}\n`,
    'utf8',
  );

  const projectConfig = {
    projectname: config.projectName,
    appid: config.clientKey,
  };
  fs.writeFileSync(
    path.join(outDir, 'project.config.json'),
    `${JSON.stringify(projectConfig, null, 2)}\n`,
    'utf8',
  );

  const assetsOutRoot = path.join(outDir, 'assets');
  console.log('\n[build-ttmg] Output summary:');
  console.log(`  game.js              ${formatBytes(fs.statSync(gameJsOut).size)}`);
  console.log(`  game.json            ${formatBytes(fs.statSync(path.join(outDir, 'game.json')).size)}`);
  console.log(`  project.config.json  ${formatBytes(fs.statSync(path.join(outDir, 'project.config.json')).size)}`);

  for (const subdir of ASSET_SUBDIRS) {
    const src = path.join(repoRoot, 'assets', subdir);
    const dest = path.join(assetsOutRoot, subdir);
    const { fileCount, totalBytes } = copyDirRecursive(src, dest);
    console.log(
      `  assets/${subdir.padEnd(13)} ${String(fileCount).padStart(3)} files  ${formatBytes(totalBytes)}`,
    );
  }

  console.log(`\n[build-ttmg] Built TikTok Native Mini Game package at ${outDir}`);
}

main().catch((err) => {
  console.error('[build-ttmg] Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
