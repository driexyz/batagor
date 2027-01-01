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

// Exact regional subpackage asset map (mirrors src/game/assetManifest.ts SUBPACKAGE_ASSET_PATHS)
const SUBPACKAGE_ASSET_PATHS = {
  jbr: [
    'assets/sprites/nanas_madu.png',
    'assets/sprites/nanas_madu_half_l.png',
    'assets/sprites/nanas_madu_half_r.png',
    'assets/sprites/udang_pesisir.png',
    'assets/sprites/udang_pesisir_half_l.png',
    'assets/sprites/udang_pesisir_half_r.png',
    'assets/sprites/kerupuk_seblak.png',
    'assets/sprites/kerupuk_seblak_half_l.png',
    'assets/sprites/kerupuk_seblak_half_r.png',
    'assets/sprites/kupat_tahu.png',
    'assets/sprites/kupat_tahu_half_l.png',
    'assets/sprites/kupat_tahu_half_r.png',
    'assets/boards/board_subang.jpg',
    'assets/boards/board_cirebon.jpg',
    'assets/boards/board_garut.jpg',
    'assets/boards/board_tasik.jpg',
    'assets/landmarks/landmark_subang.jpg',
    'assets/landmarks/landmark_cirebon.jpg',
    'assets/landmarks/landmark_garut.jpg',
    'assets/landmarks/landmark_tasik.jpg',
  ],
  jtg: [
    'assets/sprites/lumpia_semarang.png',
    'assets/sprites/lumpia_semarang_half_l.png',
    'assets/sprites/lumpia_semarang_half_r.png',
    'assets/sprites/bakpia_pathok.png',
    'assets/sprites/bakpia_pathok_half_l.png',
    'assets/sprites/bakpia_pathok_half_r.png',
    'assets/sprites/tempe_mendoan.png',
    'assets/sprites/tempe_mendoan_half_l.png',
    'assets/sprites/tempe_mendoan_half_r.png',
    'assets/sprites/sosis_solo.png',
    'assets/sprites/sosis_solo_half_l.png',
    'assets/sprites/sosis_solo_half_r.png',
    'assets/boards/board_semarang.jpg',
    'assets/boards/board_jogja.jpg',
    'assets/boards/board_purwokerto.jpg',
    'assets/boards/board_solo.jpg',
    'assets/landmarks/landmark_semarang.jpg',
    'assets/landmarks/landmark_jogja.jpg',
    'assets/landmarks/landmark_purwokerto.jpg',
    'assets/landmarks/landmark_solo.jpg',
  ],
  jtm: [
    'assets/sprites/ote_ote.png',
    'assets/sprites/ote_ote_half_l.png',
    'assets/sprites/ote_ote_half_r.png',
    'assets/sprites/sempol_malang.png',
    'assets/sprites/sempol_malang_half_l.png',
    'assets/sprites/sempol_malang_half_r.png',
    'assets/sprites/tahu_walik.png',
    'assets/sprites/tahu_walik_half_l.png',
    'assets/sprites/tahu_walik_half_r.png',
    'assets/sprites/brem_madiun.png',
    'assets/sprites/brem_madiun_half_l.png',
    'assets/sprites/brem_madiun_half_r.png',
    'assets/boards/board_surabaya.jpg',
    'assets/boards/board_malang.jpg',
    'assets/boards/board_banyuwangi.jpg',
    'assets/boards/board_madiun.jpg',
    'assets/landmarks/landmark_surabaya.jpg',
    'assets/landmarks/landmark_malang.jpg',
    'assets/landmarks/landmark_banyuwangi.jpg',
    'assets/landmarks/landmark_madiun.jpg',
  ],
};

const ASSET_TO_SUBPKG = new Map();
for (const [subName, relList] of Object.entries(SUBPACKAGE_ASSET_PATHS)) {
  for (const rel of relList) {
    ASSET_TO_SUBPKG.set(rel, subName);
  }
}

function copyDirRecursive(srcDir, destDir, relPrefix, subpkgStats) {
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
    const relAssetPath = `${relPrefix}/${entry.name}`;
    if (entry.isDirectory()) {
      const sub = copyDirRecursive(srcPath, path.join(destDir, entry.name), relAssetPath, subpkgStats);
      fileCount += sub.fileCount;
      totalBytes += sub.totalBytes;
    } else if (entry.isFile()) {
      const subName = ASSET_TO_SUBPKG.get(relAssetPath);
      const stat = fs.statSync(srcPath);
      if (subName) {
        const subDest = path.join(outDir, 'subpackages', subName, ...relAssetPath.split('/'));
        fs.mkdirSync(path.dirname(subDest), { recursive: true });
        fs.copyFileSync(srcPath, subDest);
        const cur = subpkgStats.get(subName) ?? { fileCount: 0, totalBytes: 0 };
        cur.fileCount += 1;
        cur.totalBytes += stat.size;
        subpkgStats.set(subName, cur);
      } else {
        fs.copyFileSync(srcPath, path.join(destDir, entry.name));
        fileCount += 1;
        totalBytes += stat.size;
      }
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

  const subpackageNames = Object.keys(SUBPACKAGE_ASSET_PATHS);
  const gameJson = {
    deviceOrientation: config.orientation ?? 'portrait',
    subpackages: subpackageNames.map((name) => ({
      name,
      root: `subpackages/${name}/`,
    })),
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

  const subpkgStats = new Map();
  for (const subName of subpackageNames) {
    const subDir = path.join(outDir, 'subpackages', subName);
    fs.mkdirSync(subDir, { recursive: true });
    fs.writeFileSync(
      path.join(subDir, 'game.js'),
      `// Regional subpackage asset bundle: ${subName}\n`,
      'utf8',
    );
    subpkgStats.set(subName, { fileCount: 0, totalBytes: 0 });
  }

  const assetsOutRoot = path.join(outDir, 'assets');
  let mainTotalBytes =
    fs.statSync(gameJsOut).size +
    fs.statSync(path.join(outDir, 'game.json')).size +
    fs.statSync(path.join(outDir, 'project.config.json')).size;

  console.log('\n[build-ttmg] Main package summary:');
  console.log(`  game.js              ${formatBytes(fs.statSync(gameJsOut).size)}`);
  console.log(`  game.json            ${formatBytes(fs.statSync(path.join(outDir, 'game.json')).size)}`);
  console.log(`  project.config.json  ${formatBytes(fs.statSync(path.join(outDir, 'project.config.json')).size)}`);

  for (const subdir of ASSET_SUBDIRS) {
    const src = path.join(repoRoot, 'assets', subdir);
    const dest = path.join(assetsOutRoot, subdir);
    const { fileCount, totalBytes } = copyDirRecursive(src, dest, `assets/${subdir}`, subpkgStats);
    mainTotalBytes += totalBytes;
    console.log(
      `  assets/${subdir.padEnd(13)} ${String(fileCount).padStart(3)} files  ${formatBytes(totalBytes)}`,
    );
  }
  console.log(`  MAIN TOTAL           ${formatBytes(mainTotalBytes)}`);

  let combinedTotalBytes = mainTotalBytes;
  console.log('\n[build-ttmg] Subpackages summary:');
  for (const subName of subpackageNames) {
    const st = subpkgStats.get(subName) ?? { fileCount: 0, totalBytes: 0 };
    const stubBytes = fs.statSync(path.join(outDir, 'subpackages', subName, 'game.js')).size;
    const subTotal = st.totalBytes + stubBytes;
    combinedTotalBytes += subTotal;
    console.log(
      `  subpackages/${subName.padEnd(8)} ${String(st.fileCount + 1).padStart(3)} files  ${formatBytes(subTotal)}`,
    );
  }
  console.log(`  COMBINED TOTAL       ${formatBytes(combinedTotalBytes)}`);
  console.log(`\n[build-ttmg] Built TikTok Native Mini Game package at ${outDir}`);
}

main().catch((err) => {
  console.error('[build-ttmg] Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
