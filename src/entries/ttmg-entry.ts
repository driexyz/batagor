import tiktokConfigJson from '../../tiktok.config.json';
import { startBatagorGame } from '../game/app';
import { TikTokPlatformAdapter } from '../platform/tiktokAdapter';
import type { TikTokConfig } from '../types/contracts';

const config = tiktokConfigJson as TikTokConfig;
const adapter = new TikTokPlatformAdapter(config);

startBatagorGame(adapter, config);
