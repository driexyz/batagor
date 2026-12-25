import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const configPath = path.join(repoRoot, 'tiktok.config.json');

const VALID_STATUSES = new Set(['PREVIEW', 'ENABLED', 'DISABLED']);
const REWARD_SCENES = ['REVISIT_EDUCATION', 'ADD_TO_DESKTOP'];

const TOKEN_ENDPOINT = 'https://open.tiktokapis.com/v2/oauth/token/';
const UPSERT_ENDPOINT = 'https://open.tiktokapis.com/v2/sg/minis/reward_configs/upsert';
const LIST_ENDPOINT = 'https://open.tiktokapis.com/v2/sg/minis/reward_configs';

function parseArgs(argv) {
  let status = 'PREVIEW';
  let dryRun = false;
  let checkOnly = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--check') {
      checkOnly = true;
    } else if (arg === '--status') {
      const next = argv[i + 1];
      if (!next) {
        throw new Error('Flag --status requires a value: PREVIEW | ENABLED | DISABLED');
      }
      status = next.toUpperCase();
      i += 1;
    } else if (arg.startsWith('--status=')) {
      status = arg.slice('--status='.length).toUpperCase();
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        [
          'Usage: node scripts/configure-revisit-rewards.mjs [options]',
          '',
          'Options:',
          '  --status PREVIEW|ENABLED|DISABLED   Target reward config status (default: PREVIEW)',
          '  --dry-run                           Print planned requests without network calls',
          '  --check                             Only fetch current reward configs (GET)',
          '  --help, -h                          Show this help message',
          '',
          'Environment variables:',
          '  TIKTOK_CLIENT_KEY                   TikTok Mini Game client key',
          '  TIKTOK_CLIENT_SECRET                TikTok Mini Game client secret (never logged)',
          '  REWARD_ICON_URL                     Public HTTPS URL to 180x180 RGBA reward icon',
        ].join('\n'),
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown flag: ${arg}`);
    }
  }

  if (!VALID_STATUSES.has(status)) {
    throw new Error(`Invalid --status "${status}". Must be PREVIEW, ENABLED, or DISABLED.`);
  }

  return { status, dryRun, checkOnly };
}

function maskValue(value) {
  if (!value) return '(unset)';
  if (value.length <= 6) return '***';
  return `${value.slice(0, 3)}***${value.slice(-3)}`;
}

async function requestJson(url, options) {
  const res = await fetch(url, options);
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}: ${JSON.stringify(json)}`);
  }
  return json;
}

function assertTikTokOk(res, label) {
  if (
    res?.error &&
    typeof res.error === 'object' &&
    res.error.code &&
    res.error.code !== 'ok'
  ) {
    const code = String(res.error.code);
    const message = res.error.message ? String(res.error.message) : '';
    const logId = res.error.log_id ? ` (log_id=${String(res.error.log_id)})` : '';
    throw new Error(`${label} failed: code=${code} message=${message}${logId}`);
  }
}

async function main() {
  const { status, dryRun, checkOnly } = parseArgs(process.argv.slice(2));
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

  const envClientKey = process.env.TIKTOK_CLIENT_KEY?.trim();
  const cfgClientKey =
    typeof config.clientKey === 'string' && !config.clientKey.startsWith('REPLACE_WITH_')
      ? config.clientKey.trim()
      : '';
  const clientKey = envClientKey || cfgClientKey || (dryRun ? 'DRY_RUN_CLIENT_KEY' : '');
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET?.trim() || (dryRun ? 'DRY_RUN_CLIENT_SECRET' : '');
  const cfgIconUrl =
    typeof config.revisitReward?.iconUrlPlaceholder === 'string' &&
    config.revisitReward.iconUrlPlaceholder.startsWith('https://') &&
    !config.revisitReward.iconUrlPlaceholder.includes('cdn.example.com') &&
    !config.revisitReward.iconUrlPlaceholder.includes('REPLACE_WITH_')
      ? config.revisitReward.iconUrlPlaceholder.trim()
      : '';
  const iconUrl =
    process.env.REWARD_ICON_URL?.trim() ||
    cfgIconUrl ||
    (dryRun ? config.revisitReward.iconUrlPlaceholder : '');

  if (!dryRun) {
    if (!clientKey) {
      throw new Error('Missing TIKTOK_CLIENT_KEY (or configured clientKey in tiktok.config.json).');
    }
    if (!clientSecret) {
      throw new Error('Missing TIKTOK_CLIENT_SECRET environment variable.');
    }
    if (!checkOnly && !iconUrl) {
      throw new Error('Missing REWARD_ICON_URL environment variable (public HTTPS 180x180 RGBA PNG).');
    }
  }

  const upsertPayloads = REWARD_SCENES.map((rewardScene) => ({
    reward_scene: rewardScene,
    status,
    reward_name: config.revisitReward.rewardName,
    reward_amount: String(config.revisitReward.rewardAmount),
    reward_icon_url: iconUrl,
  }));

  if (dryRun) {
    console.log('[revisit-configure] DRY RUN — no network calls executed.\n');
    console.log('1) Token request:');
    console.log(`   POST ${TOKEN_ENDPOINT}`);
    console.log('   Content-Type: application/x-www-form-urlencoded');
    console.log(
      `   client_key=${maskValue(clientKey)}&client_secret=[REDACTED]&grant_type=client_credentials\n`,
    );

    if (!checkOnly) {
      console.log('2) Upsert requests:');
      for (const payload of upsertPayloads) {
        console.log(`   POST ${UPSERT_ENDPOINT}`);
        console.log('   Authorization: Bearer [REDACTED]');
        console.log(`   ${JSON.stringify(payload, null, 2).replace(/\n/g, '\n   ')}\n`);
      }
    }

    console.log(`${checkOnly ? '2' : '3'}) Verification request:`);
    console.log(`   GET ${LIST_ENDPOINT}`);
    console.log('   Authorization: Bearer [REDACTED]');
    return;
  }

  // Live API execution
  const tokenBody = new URLSearchParams({
    client_key: clientKey,
    client_secret: clientSecret,
    grant_type: 'client_credentials',
  });

  console.log(`[revisit-configure] Fetching client_credentials token for ${maskValue(clientKey)}...`);
  const tokenRes = await requestJson(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: tokenBody.toString(),
  });

  const accessToken = tokenRes.access_token ?? tokenRes.data?.access_token;
  if (!accessToken || typeof accessToken !== 'string') {
    const errCode = tokenRes.error ? String(tokenRes.error) : 'unknown';
    const errDesc = tokenRes.error_description ? String(tokenRes.error_description) : '';
    throw new Error(
      `OAuth token response did not include access_token (error=${errCode}${errDesc ? `, description=${errDesc}` : ''}).`,
    );
  }

  const authHeaders = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  };

  if (!checkOnly) {
    for (const payload of upsertPayloads) {
      console.log(`[revisit-configure] Upserting ${payload.reward_scene} (status=${status})...`);
      const upsertRes = await requestJson(UPSERT_ENDPOINT, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(payload),
      });
      assertTikTokOk(upsertRes, `Upsert ${payload.reward_scene}`);
      console.log(`[revisit-configure] Upsert response (${payload.reward_scene}):`, JSON.stringify(upsertRes));
    }
  }

  console.log('[revisit-configure] Fetching current reward configurations...');
  const listRes = await requestJson(LIST_ENDPOINT, {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  assertTikTokOk(listRes, 'List reward configs');
  console.log('[revisit-configure] Current configs:', JSON.stringify(listRes, null, 2));
}

main().catch((err) => {
  console.error('[revisit-configure] Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
