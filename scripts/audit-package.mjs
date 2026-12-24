import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const ttmgDir = path.join(repoRoot, 'dist', 'ttmg');
const MAX_PACKAGE_BYTES = 4 * 1024 * 1024; // 4 MB strict TikTok Mini Game budget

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

function walkFolderSizes(rootDir) {
  const folderBytes = new Map();
  const folderFiles = new Map();
  let totalBytes = 0;

  function visit(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        visit(fullPath);
      } else if (entry.isFile()) {
        const size = fs.statSync(fullPath).size;
        totalBytes += size;
        const relDir = path.relative(rootDir, currentDir) || '(root)';
        folderBytes.set(relDir, (folderBytes.get(relDir) ?? 0) + size);
        folderFiles.set(relDir, (folderFiles.get(relDir) ?? 0) + 1);
      }
    }
  }

  visit(rootDir);
  return { folderBytes, folderFiles, totalBytes };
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

  for (const jsonName of ['game.json', 'project.config.json']) {
    const jsonPath = path.join(ttmgDir, jsonName);
    if (!fs.existsSync(jsonPath)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      if (jsonName === 'game.json' && !parsed.deviceOrientation) {
        errors.push('game.json is missing deviceOrientation.');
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

  // 4. Per-folder size breakdown & 4 MB cap
  const { folderBytes, folderFiles, totalBytes } = walkFolderSizes(ttmgDir);
  const sortedFolders = [...folderBytes.keys()].sort();

  console.log('\n[audit-package] Package size breakdown (dist/ttmg/):');
  for (const folder of sortedFolders) {
    const count = folderFiles.get(folder) ?? 0;
    const bytes = folderBytes.get(folder) ?? 0;
    console.log(`  ${folder.padEnd(22)} ${String(count).padStart(3)} files  ${formatBytes(bytes)}`);
  }
  console.log('  ------------------------------------------------');
  console.log(
    `  ${'TOTAL'.padEnd(22)} ${String([...folderFiles.values()].reduce((a, b) => a + b, 0)).padStart(3)} files  ${formatBytes(totalBytes)} / ${formatBytes(MAX_PACKAGE_BYTES)}`,
  );

  if (totalBytes > MAX_PACKAGE_BYTES) {
    errors.push(
      `Package exceeds 4 MB cap: ${totalBytes} bytes (${formatBytes(totalBytes)} > ${MAX_PACKAGE_BYTES} bytes).`,
    );
  }

  if (errors.length > 0) {
    console.error('\n[audit-package] FAIL:');
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log('\n[audit-package] PASS: dist/ttmg/ meets all TikTok Native release checks.');
}

main();
