import type { PlatformImage } from '../types/contracts';

export type UiAtlasKey =
  | 'speaker_on'
  | 'speaker_off'
  | 'pause'
  | 'star_full'
  | 'star_empty'
  | 'heart_full'
  | 'heart_empty'
  | 'padlock'
  | 'warung'
  | 'daily_clipboard'
  | 'trophy'
  | 'flame'
  | 'timer'
  | 'chest'
  | 'crown'
  | 'compass'
  | 'calendar_stamp'
  | 'ticket_cuti'
  | 'recipe_book'
  | 'share_card'
  | 'plate_atelier'
  | 'night_lantern'
  | 'festival_banner'
  | 'gerobak_wrench'
  | 'awning_strip';

export interface AtlasRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const UI_ATLAS_RECTS: Record<UiAtlasKey, AtlasRect> = {
  // Row 0 (64x64 HUD icons)
  speaker_on: { x: 0, y: 0, w: 64, h: 64 },
  speaker_off: { x: 64, y: 0, w: 64, h: 64 },
  pause: { x: 128, y: 0, w: 64, h: 64 },
  star_full: { x: 192, y: 0, w: 64, h: 64 },
  star_empty: { x: 256, y: 0, w: 64, h: 64 },
  heart_full: { x: 320, y: 0, w: 64, h: 64 },
  heart_empty: { x: 384, y: 0, w: 64, h: 64 },
  padlock: { x: 448, y: 0, w: 64, h: 64 },
  // Row 1 (64x64 Feature icons)
  warung: { x: 0, y: 64, w: 64, h: 64 },
  daily_clipboard: { x: 64, y: 64, w: 64, h: 64 },
  trophy: { x: 128, y: 64, w: 64, h: 64 },
  flame: { x: 192, y: 64, w: 64, h: 64 },
  timer: { x: 256, y: 64, w: 64, h: 64 },
  chest: { x: 320, y: 64, w: 64, h: 64 },
  crown: { x: 384, y: 64, w: 64, h: 64 },
  compass: { x: 448, y: 64, w: 64, h: 64 },
  // Row 2 (512x80 scalloped warung awning strip)
  awning_strip: { x: 0, y: 128, w: 512, h: 80 },
  // Row 3 (y=256, 64x64 v1.8-v2.0 Roadmap icons)
  calendar_stamp: { x: 0, y: 256, w: 64, h: 64 },
  ticket_cuti: { x: 64, y: 256, w: 64, h: 64 },
  recipe_book: { x: 128, y: 256, w: 64, h: 64 },
  share_card: { x: 192, y: 256, w: 64, h: 64 },
  plate_atelier: { x: 256, y: 256, w: 64, h: 64 },
  night_lantern: { x: 320, y: 256, w: 64, h: 64 },
  festival_banner: { x: 384, y: 256, w: 64, h: 64 },
  gerobak_wrench: { x: 448, y: 256, w: 64, h: 64 },
};

function isAtlasReady(atlas?: PlatformImage): atlas is PlatformImage {
  return Boolean(atlas && atlas.width > 0 && atlas.height > 0);
}

export function drawAtlasIcon(
  ctx: CanvasRenderingContext2D,
  atlas: PlatformImage | undefined,
  key: Exclude<UiAtlasKey, 'awning_strip'>,
  cx: number,
  cy: number,
  size: number,
): boolean {
  if (!isAtlasReady(atlas)) return false;
  const r = UI_ATLAS_RECTS[key];
  ctx.drawImage(
    atlas as unknown as CanvasImageSource,
    r.x,
    r.y,
    r.w,
    r.h,
    cx - size * 0.5,
    cy - size * 0.5,
    size,
    size,
  );
  return true;
}

export function drawAtlasAwning(
  ctx: CanvasRenderingContext2D,
  atlas: PlatformImage | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
): boolean {
  if (!isAtlasReady(atlas)) return false;
  const r = UI_ATLAS_RECTS.awning_strip;
  ctx.save();
  // Ground cast shadow onto panel beneath the awning scallops
  ctx.fillStyle = 'rgba(28, 10, 4, 0.28)';
  ctx.fillRect(x + 8, y + h - 8, Math.max(0, w - 16), 9);
  ctx.drawImage(
    atlas as unknown as CanvasImageSource,
    r.x,
    r.y,
    r.w,
    r.h,
    x,
    y,
    w,
    h,
  );
  ctx.restore();
  return true;
}
