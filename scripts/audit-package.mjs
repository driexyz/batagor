import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const ttmgDir = path.join(repoRoot, 'dist', 'ttmg');
const MAX_MAIN_PACKAGE_BYTES = 4 * 1024 * 1024; // 4 MB strict TikTok Mini Game main budget
const MAX_SUBPACKAGE_BYTES = 4 * 1024 * 1024; // 4 MB per subpackage
const MAX_TOTAL_BYTES = 20 * 1024 * 1024; // 20 MB total package budget
const EXPECTED_SUBPACKAGES = ['jbr', 'jtg', 'jtm'];

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const FORBIDDEN_LITERALS = [
  'document.createElement',
  'document.getElementById',
  'document.querySelector',
  'localStorage',
  'roundRect(',
  'minis.js',
  'startEntranceMission',
  'getEntranceMissionReward',
  'addShortcut',
  'getShortcutMissionReward',
  'CLIENT_SECRET',
  'open.tiktokapis.com',
];

// Match standalone AudioContext / webkitAudioContext without flagging TikTok's createInnerAudioContext
const FORBIDDEN_AUDIO_CONTEXT_RE = /(?<![A-Za-z0-9_])(webkit)?AudioContext(?![A-Za-z0-9_])/g;

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function walkFolderSizes(rootDir, excludeTopDir = null) {
  const folderBytes = new Map();
  const folderFiles = new Map();
  const relFiles = new Set();
  let totalBytes = 0;

  function visit(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (excludeTopDir && currentDir === rootDir && entry.name === excludeTopDir) {
        continue;
      }
      if (entry.isDirectory()) {
        visit(fullPath);
      } else if (entry.isFile()) {
        const size = fs.statSync(fullPath).size;
        totalBytes += size;
        const relDir = path.relative(rootDir, currentDir) || '(root)';
        folderBytes.set(relDir, (folderBytes.get(relDir) ?? 0) + size);
        folderFiles.set(relDir, (folderFiles.get(relDir) ?? 0) + 1);
        relFiles.add(path.relative(rootDir, fullPath).split(path.sep).join('/'));
      }
    }
  }

  visit(rootDir);
  return { folderBytes, folderFiles, relFiles, totalBytes };
}

function inspectPngIhdr(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 26) {
    throw new Error('File too small to be a valid PNG.');
  }
  if (!buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('Invalid PNG signature.');
  }
  const chunkType = buf.subarray(12, 16).toString('ascii');
  if (chunkType !== 'IHDR') {
    throw new Error(`Expected IHDR chunk, found ${chunkType}.`);
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bitDepth: buf[24],
    colorType: buf[25],
    bytes: buf.length,
  };
}

function main() {
  const errors = [];

  if (!fs.existsSync(ttmgDir)) {
    console.error(`[audit-package] FAIL: ${ttmgDir} does not exist. Run npm run build:ttmg first.`);
    process.exit(1);
  }

  // 1. Required files and JSON parsing
  const requiredFiles = ['game.js', 'game.json', 'project.config.json'];
  for (const name of requiredFiles) {
    const filePath = path.join(ttmgDir, name);
    if (!fs.existsSync(filePath)) {
      errors.push(`Missing required file: dist/ttmg/${name}`);
    }
  }

  let parsedGameJson = null;
  for (const jsonName of ['game.json', 'project.config.json']) {
    const jsonPath = path.join(ttmgDir, jsonName);
    if (!fs.existsSync(jsonPath)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      if (jsonName === 'game.json') {
        parsedGameJson = parsed;
        if (!parsed.deviceOrientation) {
          errors.push('game.json is missing deviceOrientation.');
        }
      }
      if (jsonName === 'project.config.json' && (!parsed.projectname || !parsed.appid)) {
        errors.push('project.config.json is missing projectname or appid.');
      }
    } catch (err) {
      errors.push(`Failed to parse ${jsonName}: ${err instanceof Error ? err.message : err}`);
    }
  }

  // 2. Forbidden token scan on dist/ttmg/game.js
  const gameJsPath = path.join(ttmgDir, 'game.js');
  if (fs.existsSync(gameJsPath)) {
    const code = fs.readFileSync(gameJsPath, 'utf8');
    for (const token of FORBIDDEN_LITERALS) {
      if (code.includes(token)) {
        errors.push(`Forbidden token found in dist/ttmg/game.js: "${token}"`);
      }
    }
    const audioMatches = code.match(FORBIDDEN_AUDIO_CONTEXT_RE);
    if (audioMatches && audioMatches.length > 0) {
      errors.push(
        `Forbidden Web Audio API found in dist/ttmg/game.js: ${[...new Set(audioMatches)].join(', ')}`,
      );
    }
  }

  // 3. Revisit reward icon PNG IHDR validation (180x180 RGBA)
  const rewardIconRel = path.join('assets', 'icons', 'revisit-reward-koin-180.png');
  const rewardIconInDist = path.join(ttmgDir, rewardIconRel);
  if (!fs.existsSync(rewardIconInDist)) {
    errors.push(`Missing revisit reward icon in package: dist/ttmg/${rewardIconRel}`);
  } else {
    try {
      const ihdr = inspectPngIhdr(rewardIconInDist);
      console.log(
        `[audit-package] Icon ${rewardIconRel}: ${ihdr.width}x${ihdr.height} colorType=${ihdr.colorType} bitDepth=${ihdr.bitDepth} (${formatBytes(ihdr.bytes)})`,
      );
      if (ihdr.width !== 180 || ihdr.height !== 180 || ihdr.colorType !== 6) {
        errors.push(
          `Invalid revisit reward icon IHDR (${ihdr.width}x${ihdr.height}, colorType=${ihdr.colorType}). Expected 180x180 RGBA (colorType=6).`,
        );
      }
    } catch (err) {
      errors.push(`Failed reading ${rewardIconRel}: ${err instanceof Error ? err.message : err}`);
    }
  }

  // 4. Main package size breakdown & 4 MB cap
  const mainStats = walkFolderSizes(ttmgDir, 'subpackages');
  const sortedMainFolders = [...mainStats.folderBytes.keys()].sort();

  console.log('\n[audit-package] Main package breakdown (excluding subpackages/):');
  for (const folder of sortedMainFolders) {
    const count = mainStats.folderFiles.get(folder) ?? 0;
    const bytes = mainStats.folderBytes.get(folder) ?? 0;
    console.log(`  ${folder.padEnd(22)} ${String(count).padStart(3)} files  ${formatBytes(bytes)}`);
  }
  console.log('  ------------------------------------------------');
  console.log(
    `  ${'MAIN TOTAL'.padEnd(22)} ${String([...mainStats.folderFiles.values()].reduce((a, b) => a + b, 0)).padStart(3)} files  ${formatBytes(mainStats.totalBytes)} / ${formatBytes(MAX_MAIN_PACKAGE_BYTES)}`,
  );

  if (mainStats.totalBytes > MAX_MAIN_PACKAGE_BYTES) {
    errors.push(
      `Main package exceeds 4 MB cap: ${mainStats.totalBytes} bytes (${formatBytes(mainStats.totalBytes)} > ${MAX_MAIN_PACKAGE_BYTES} bytes).`,
    );
  }

  // 5. Subpackages validation (jbr, jtg, jtm)
  const declaredSubs = Array.isArray(parsedGameJson?.subpackages) ? parsedGameJson.subpackages : [];
  const declaredMap = new Map(declaredSubs.map((entry) => [entry?.name, entry?.root]));
  let combinedTotalBytes = mainStats.totalBytes;

  console.log('\n[audit-package] Subpackages breakdown:');
  for (const subName of EXPECTED_SUBPACKAGES) {
    const rootRel = declaredMap.get(subName);
    if (!rootRel) {
      errors.push(`game.json.subpackages is missing entry "${subName}".`);
      continue;
    }
    const normalizedRoot = String(rootRel).replace(/\/+$/, '');
    const subDir = path.join(ttmgDir, normalizedRoot);
    if (!fs.existsSync(subDir)) {
      errors.push(`Missing subpackage directory: dist/ttmg/${normalizedRoot}`);
      continue;
    }
    const stubPath = path.join(subDir, 'game.js');
    if (!fs.existsSync(stubPath)) {
      errors.push(`Missing subpackage stub: dist/ttmg/${normalizedRoot}/game.js`);
    }
    const subStats = walkFolderSizes(subDir);
    combinedTotalBytes += subStats.totalBytes;
    const fileCount = [...subStats.folderFiles.values()].reduce((a, b) => a + b, 0);
    console.log(
      `  ${normalizedRoot.padEnd(22)} ${String(fileCount).padStart(3)} files  ${formatBytes(subStats.totalBytes)} / ${formatBytes(MAX_SUBPACKAGE_BYTES)}`,
    );

    if (subStats.totalBytes > MAX_SUBPACKAGE_BYTES) {
      errors.push(
        `Subpackage "${subName}" exceeds 4 MB cap: ${subStats.totalBytes} bytes (${formatBytes(subStats.totalBytes)}).`,
      );
    }

    // Ensure no regional asset is duplicated inside main dist/ttmg/assets/
    for (const rel of subStats.relFiles) {
      if (rel === 'game.js') continue;
      if (mainStats.relFiles.has(rel)) {
        errors.push(`Duplicate regional asset in main package (also in ${subName}): ${rel}`);
      }
    }
  }

  console.log('  ------------------------------------------------');
  console.log(
    `  ${'COMBINED TOTAL'.padEnd(22)} ${formatBytes(combinedTotalBytes)} / ${formatBytes(MAX_TOTAL_BYTES)}`,
  );

  if (combinedTotalBytes > MAX_TOTAL_BYTES) {
    errors.push(
      `Combined package exceeds 20 MB cap: ${combinedTotalBytes} bytes (${formatBytes(combinedTotalBytes)}).`,
    );
  }

  if (errors.length > 0) {
    console.error('\n[audit-package] FAIL:');
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log('\n[audit-package] PASS: dist/ttmg/ main + jbr/jtg/jtm subpackages meet all TikTok release checks.');
}

main();
