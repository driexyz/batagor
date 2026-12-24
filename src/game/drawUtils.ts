export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HitRegion {
  id: string;
  rect: Rect;
}

export type ButtonTheme = 'gold' | 'emerald' | 'crimson' | 'wood' | 'cream' | 'slate';

export interface ButtonStyleOptions {
  theme: ButtonTheme;
  subLabel?: string;
  badgeText?: string;
  fontSize?: number;
  radius?: number;
  pressed?: boolean;
  disabled?: boolean;
  activeTab?: boolean;
}

const BUTTON_PALETTES: Record<
  ButtonTheme,
  { top: string; bottom: string; lip: string; border: string; text: string; subText: string; gloss: string }
> = {
  gold: {
    top: '#FFD95A',
    bottom: '#F39B1D',
    lip: '#9B4B07',
    border: '#3C1B06',
    text: '#2B1203',
    subText: '#572808',
    gloss: 'rgba(255, 252, 224, 0.55)',
  },
  emerald: {
    top: '#4AE08C',
    bottom: '#18A85C',
    lip: '#0A5E32',
    border: '#0B2F1B',
    text: '#FFFFFF',
    subText: '#DDFEEB',
    gloss: 'rgba(218, 255, 232, 0.42)',
  },
  crimson: {
    top: '#FF6B6B',
    bottom: '#D92F3B',
    lip: '#7C121B',
    border: '#36090D',
    text: '#FFFFFF',
    subText: '#FFE2E2',
    gloss: 'rgba(255, 230, 230, 0.4)',
  },
  wood: {
    top: '#A46437',
    bottom: '#703D1E',
    lip: '#3F200E',
    border: '#261106',
    text: '#FFF3DA',
    subText: '#F0CFA0',
    gloss: 'rgba(255, 233, 198, 0.28)',
  },
  cream: {
    top: '#FFF7E4',
    bottom: '#F0DCB3',
    lip: '#AE8D5A',
    border: '#4A2B11',
    text: '#3A1E0A',
    subText: '#724621',
    gloss: 'rgba(255, 255, 255, 0.65)',
  },
  slate: {
    top: '#606B7D',
    bottom: '#3F4858',
    lip: '#232833',
    border: '#171B24',
    text: '#E6ECF5',
    subText: '#BDC8DA',
    gloss: 'rgba(255, 255, 255, 0.2)',
  },
};

export function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const safeW = Math.max(0, w);
  const safeH = Math.max(0, h);
  const radius = Math.max(0, Math.min(r, safeW * 0.5, safeH * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + safeW - radius, y);
  ctx.arcTo(x + safeW, y, x + safeW, y + radius, radius);
  ctx.lineTo(x + safeW, y + safeH - radius);
  ctx.arcTo(x + safeW, y + safeH, x + safeW - radius, y + safeH, radius);
  ctx.lineTo(x + radius, y + safeH);
  ctx.arcTo(x, y + safeH, x, y + safeH - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: string | CanvasGradient,
  stroke?: string,
  lineWidth = 2,
): void {
  roundedRectPath(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke && lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export function drawOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  fill: string | CanvasGradient,
  stroke = '#2C1407',
  strokeWidth = 5,
  align: CanvasTextAlign = 'center',
  baseline: CanvasTextBaseline = 'middle',
): void {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  if (strokeWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeWidth;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number,
): void {
  ctx.beginPath();
  let rot = -Math.PI * 0.5;
  const step = Math.PI / spikes;
  ctx.moveTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
  for (let i = 0; i < spikes; i += 1) {
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
  }
  ctx.closePath();
}

export function drawHeartPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
): void {
  const topY = cy - size * 0.35;
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.55);
  ctx.bezierCurveTo(
    cx - size * 0.95,
    cy + size * 0.05,
    cx - size * 0.95,
    topY - size * 0.5,
    cx,
    topY + size * 0.12,
  );
  ctx.bezierCurveTo(
    cx + size * 0.95,
    topY - size * 0.5,
    cx + size * 0.95,
    cy + size * 0.05,
    cx,
    cy + size * 0.55,
  );
  ctx.closePath();
}

export function drawButton(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  label: string,
  opts: ButtonStyleOptions,
): void {
  const palette = opts.disabled ? BUTTON_PALETTES.slate : BUTTON_PALETTES[opts.theme];
  const r = opts.radius ?? Math.min(20, rect.h * 0.35);
  const lipH = opts.pressed ? 2 : 6;
  const offsetY = opts.pressed ? 4 : 0;
  const bx = rect.x;
  const by = rect.y + offsetY;
  const bw = rect.w;
  const bh = rect.h - 4;

  ctx.save();
  if (opts.disabled) {
    ctx.globalAlpha = 0.72;
  }

  // Soft ground shadow
  drawRoundedRect(ctx, bx, by + lipH + 2, bw, bh, r, 'rgba(0, 0, 0, 0.28)');

  // Extruded bottom lip
  drawRoundedRect(ctx, bx, by + lipH, bw, bh, r, palette.lip, palette.border, 3);

  // Main face gradient
  const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
  grad.addColorStop(0, palette.top);
  grad.addColorStop(1, palette.bottom);
  drawRoundedRect(ctx, bx, by, bw, bh, r, grad, palette.border, 3);

  // Upper inner highlight gloss
  drawRoundedRect(
    ctx,
    bx + 5,
    by + 4,
    bw - 10,
    Math.max(8, bh * 0.38),
    Math.max(4, r - 5),
    palette.gloss,
  );

  // Label
  const fontSize = opts.fontSize ?? Math.max(15, Math.min(24, bh * 0.38));
  const hasSub = Boolean(opts.subLabel);
  const labelY = hasSub ? by + bh * 0.39 : by + bh * 0.51;

  ctx.font = `900 ${fontSize}px "Trebuchet MS", "Arial Rounded MT Bold", "Helvetica Neue", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (palette.text === '#FFFFFF' || palette.text === '#FFF3DA') {
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(25, 10, 4, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeText(label, bx + bw * 0.5, labelY);
  }
  ctx.fillStyle = palette.text;
  ctx.fillText(label, bx + bw * 0.5, labelY);

  if (opts.subLabel) {
    ctx.font = `700 ${Math.max(11, Math.round(fontSize * 0.58))}px "Trebuchet MS", "Helvetica Neue", sans-serif`;
    ctx.fillStyle = palette.subText;
    ctx.fillText(opts.subLabel, bx + bw * 0.5, by + bh * 0.72);
  }

  // Optional corner badge (e.g., Best score or price tag)
  if (opts.badgeText) {
    const badgeW = Math.max(66, opts.badgeText.length * 8.2 + 18);
    const badgeH = 22;
    const badgeX = bx + bw - badgeW - 8;
    const badgeY = by - 9;
    drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 11, '#2D1609', '#FFD43B', 2);
    ctx.font = '800 11px "Trebuchet MS", "Helvetica Neue", sans-serif';
    ctx.fillStyle = '#FFE888';
    ctx.fillText(opts.badgeText, badgeX + badgeW * 0.5, badgeY + badgeH * 0.52);
  }

  ctx.restore();
}

export function hitTestRect(x: number, y: number, rect: Rect): boolean {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function createHitRegistry(): {
  regions: HitRegion[];
  add: (id: string, rect: Rect) => void;
  find: (x: number, y: number) => string | null;
} {
  const regions: HitRegion[] = [];
  return {
    regions,
    add(id: string, rect: Rect) {
      regions.push({ id, rect });
    },
    find(x: number, y: number): string | null {
      // Iterate reverse so top-most drawn button wins
      for (let i = regions.length - 1; i >= 0; i -= 1) {
        if (hitTestRect(x, y, regions[i].rect)) {
          return regions[i].id;
        }
      }
      return null;
    },
  };
}
