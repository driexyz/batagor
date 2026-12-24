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

  // Main painted signboard face (warm directional gradient, zero Web 2.0 gloss bar)
  const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
  grad.addColorStop(0, palette.top);
  grad.addColorStop(1, palette.bottom);
  drawRoundedRect(ctx, bx, by, bw, bh, r, grad, palette.border, 3.5);

  // Crisp inner warm bevel outline
  ctx.save();
  roundedRectPath(ctx, bx + 4, by + 4, bw - 8, bh - 8, Math.max(4, r - 4));
  ctx.strokeStyle = 'rgba(255, 248, 224, 0.24)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Subtle wood-grain lines & brass corner pins on wooden signboards
  if (opts.theme === 'wood' && !opts.disabled) {
    ctx.strokeStyle = 'rgba(42, 18, 6, 0.22)';
    ctx.lineWidth = 1.4;
    for (let g = 1; g <= 2; g += 1) {
      const gy = by + (bh * g) / 3;
      ctx.beginPath();
      ctx.moveTo(bx + 12, gy);
      ctx.lineTo(bx + bw - 12, gy + (g === 1 ? 1.5 : -1));
      ctx.stroke();
    }
    ctx.fillStyle = '#F2C14E';
    const pinOff = 10;
    const pins = [
      [bx + pinOff, by + pinOff],
      [bx + bw - pinOff, by + pinOff],
      [bx + pinOff, by + bh - pinOff],
      [bx + bw - pinOff, by + bh - pinOff],
    ];
    for (let i = 0; i < pins.length; i += 1) {
      ctx.beginPath();
      ctx.arc(pins[i][0], pins[i][1], 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Twin comic cel-shaded specular dashes in upper-left corner
  ctx.fillStyle = 'rgba(255, 252, 232, 0.55)';
  roundedRectPath(ctx, bx + 11, by + 7, 14, 4, 2);
  ctx.fill();
  roundedRectPath(ctx, bx + 29, by + 7, 6, 4, 2);
  ctx.fill();
  ctx.restore();

  // Label
  const fontSize = opts.fontSize ?? Math.max(15, Math.min(24, bh * 0.38));
  const hasSub = Boolean(opts.subLabel);
  const labelY = hasSub ? by + bh * 0.39 : by + bh * 0.51;

  ctx.font = `900 ${fontSize}px "Trebuchet MS", "Arial Rounded MT Bold", "Helvetica Neue", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (palette.text === '#FFFFFF' || palette.text === '#FFF3DA') {
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(25, 10, 4, 0.62)';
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

  // Optional recessed inside pill badge (no overhanging sticker corners)
  if (opts.badgeText) {
    const badgeW = Math.max(66, opts.badgeText.length * 7.8 + 18);
    const badgeH = 22;
    const badgeX = bx + bw - badgeW - 12;
    const badgeY = by + (bh - badgeH) * 0.5;
    drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 11, 'rgba(34, 16, 6, 0.85)', '#FFD43B', 1.8);
    ctx.font = '800 11px "Trebuchet MS", "Helvetica Neue", sans-serif';
    ctx.fillStyle = '#FFE888';
    ctx.fillText(opts.badgeText, badgeX + badgeW * 0.5, badgeY + badgeH * 0.52);
  }

  ctx.restore();
}

export function drawWarungAwning(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const stripeCount = Math.max(6, Math.round(w / 46));
  const stripeW = w / stripeCount;
  const scallopR = stripeW * 0.5;
  const bodyH = Math.max(10, h - scallopR * 0.65);

  ctx.save();
  // Soft underside cast shadow onto the parchment/wood panel
  ctx.fillStyle = 'rgba(28, 10, 4, 0.34)';
  ctx.beginPath();
  ctx.moveTo(x + 4, y + bodyH + 6);
  for (let i = 0; i < stripeCount; i += 1) {
    const cx = x + i * stripeW + scallopR;
    ctx.arc(cx, y + bodyH + 6, scallopR, Math.PI, 0, true);
  }
  ctx.lineTo(x + w - 4, y + bodyH);
  ctx.closePath();
  ctx.fill();

  // Alternating Bandung warung terracotta-red & warm cream scalloped drapes
  for (let i = 0; i < stripeCount; i += 1) {
    const sx = x + i * stripeW;
    const isRed = i % 2 === 0;
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    if (isRed) {
      grad.addColorStop(0, '#DC4A37');
      grad.addColorStop(1, '#AE281A');
    } else {
      grad.addColorStop(0, '#FFF8E5');
      grad.addColorStop(1, '#F1DCAC');
    }

    ctx.beginPath();
    if (i === 0) {
      ctx.moveTo(sx, y + 18);
      ctx.quadraticCurveTo(sx, y, sx + 18, y);
    } else {
      ctx.moveTo(sx, y);
    }
    if (i === stripeCount - 1) {
      ctx.lineTo(sx + stripeW - 18, y);
      ctx.quadraticCurveTo(sx + stripeW, y, sx + stripeW, y + 18);
    } else {
      ctx.lineTo(sx + stripeW, y);
    }
    ctx.lineTo(sx + stripeW, y + bodyH);
    ctx.arc(sx + scallopR, y + bodyH, scallopR, 0, Math.PI, false);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#3A1806';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  // Subtle brass mounting bar across top
  drawRoundedRect(ctx, x - 3, y - 2, w + 6, 8, 4, '#E8B84B', '#3A1806', 2);
  ctx.restore();
}

export function drawStampBadge(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  angleRad: number,
  color: string,
  scale = 1,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);
  ctx.scale(scale, scale);

  ctx.font = '900 18px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif';
  const tw = ctx.measureText(text).width;
  const w = Math.max(122, tw + 34);
  const h = 42;

  // Translucent ink fill + double-ring distressed rubber stamp frame
  drawRoundedRect(ctx, -w * 0.5, -h * 0.5, w, h, 8, 'rgba(255, 248, 228, 0.90)', color, 4);
  ctx.save();
  roundedRectPath(ctx, -w * 0.5 + 5, -h * 0.5 + 5, w - 10, h - 10, 5);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 3]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 1);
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
