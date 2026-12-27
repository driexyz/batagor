import type { PlatformImage } from '../types/contracts';
import { fontSpec } from './typography';
import { drawAtlasAwning } from './uiAtlas';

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

export type PanelVariant =
  | 'warung'
  | 'clipboard'
  | 'trophy_cabinet'
  | 'chili_alert'
  | 'chalkboard'
  | 'receipt';

export interface ButtonStyleOptions {
  theme: ButtonTheme;
  subLabel?: string;
  badgeText?: string;
  fontSize?: number;
  radius?: number;
  pressed?: boolean;
  disabled?: boolean;
  activeTab?: boolean;
  leftInset?: number;
  rightInset?: number;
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

export function drawAutoFitOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  baseSize: number,
  minSize: number,
  weight: number,
  fill: string | CanvasGradient,
  stroke = '#2C1407',
  strokeWidth = 5,
  align: CanvasTextAlign = 'center',
  baseline: CanvasTextBaseline = 'middle',
): void {
  const safeMax = Math.max(16, maxWidth);
  let size = baseSize;
  ctx.save();
  ctx.font = fontSpec(weight, size);
  while (size > minSize && ctx.measureText(text).width > safeMax) {
    size -= 0.5;
    ctx.font = fontSpec(weight, size);
  }
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  if (strokeWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeWidth;
    ctx.strokeText(text, x, y, safeMax);
  }
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y, safeMax);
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

  // Pre-compute badge width so label/subLabel auto-fit cleanly inside remaining width
  const badgeW = opts.badgeText ? Math.max(66, opts.badgeText.length * 7.8 + 18) : 0;
  const padLeft = 10 + (opts.leftInset ?? 0);
  const padRight = 10 + Math.max(opts.rightInset ?? 0, opts.badgeText ? badgeW + 14 : 0);
  const availW = Math.max(20, bw - padLeft - padRight);
  const textCenterX =
    opts.leftInset || opts.rightInset || opts.badgeText
      ? bx + padLeft + availW * 0.5
      : bx + bw * 0.5;

  // Auto-fit main label
  let fontSize = opts.fontSize ?? Math.max(15, Math.min(24, bh * 0.38));
  const minFont = Math.min(fontSize, 10);
  const hasSub = Boolean(opts.subLabel);
  const labelY = hasSub ? by + bh * 0.39 : by + bh * 0.51;

  if (label) {
    ctx.font = fontSpec(900, fontSize);
    while (fontSize > minFont && ctx.measureText(label).width > availW) {
      fontSize -= 0.5;
      ctx.font = fontSpec(900, fontSize);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (palette.text === '#FFFFFF' || palette.text === '#FFF3DA') {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(25, 10, 4, 0.62)';
      ctx.lineWidth = 4;
      ctx.strokeText(label, textCenterX, labelY, availW);
    }
    ctx.fillStyle = palette.text;
    ctx.fillText(label, textCenterX, labelY, availW);
  }

  if (opts.subLabel) {
    let subSize = Math.max(11, Math.round((opts.fontSize ?? fontSize) * 0.56));
    const minSub = 9;
    ctx.font = fontSpec(700, subSize);
    while (subSize > minSub && ctx.measureText(opts.subLabel).width > availW) {
      subSize -= 0.5;
      ctx.font = fontSpec(700, subSize);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.subText;
    ctx.fillText(opts.subLabel, textCenterX, by + bh * 0.72, availW);
  }

  // Optional recessed inside pill badge (no overhanging sticker corners)
  if (opts.badgeText) {
    const badgeH = 22;
    const badgeX = bx + bw - badgeW - 12;
    const badgeY = by + (bh - badgeH) * 0.5;
    drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 11, 'rgba(34, 16, 6, 0.85)', '#FFD43B', 1.8);
    ctx.font = fontSpec(800, 11);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFE888';
    ctx.fillText(opts.badgeText, badgeX + badgeW * 0.5, badgeY + badgeH * 0.52, badgeW - 8);
  }

  ctx.restore();
}

export function drawWarungAwning(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  uiAtlas?: PlatformImage,
): void {
  if (drawAtlasAwning(ctx, uiAtlas, x, y, w, h)) {
    return;
  }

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

export function drawThemedPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  variant: PanelVariant,
  accent = '#D89E36',
  uiAtlas?: PlatformImage,
): void {
  // Ground drop shadow
  drawRoundedRect(ctx, x, y + 10, w, h, 26, 'rgba(0, 0, 0, 0.44)');

  if (variant === 'clipboard') {
    // Warm bamboo/teak chef's clipboard board with brushed-steel top spring clip
    const board = ctx.createLinearGradient(x, y, x, y + h);
    board.addColorStop(0, '#B98249');
    board.addColorStop(1, '#7A4D22');
    drawRoundedRect(ctx, x, y, w, h, 24, board, '#2B1506', 4.5);

    // Cream lined order-ticket sheet clamped inside
    const sheet = ctx.createLinearGradient(x, y + 16, x, y + h - 14);
    sheet.addColorStop(0, '#FFFDF4');
    sheet.addColorStop(1, '#F3E3BE');
    drawRoundedRect(ctx, x + 13, y + 18, w - 26, h - 32, 16, sheet, '#B89460', 2);

    ctx.save();
    ctx.strokeStyle = 'rgba(154, 118, 78, 0.14)';
    ctx.lineWidth = 1;
    for (let gy = y + 48; gy < y + h - 24; gy += 24) {
      ctx.beginPath();
      ctx.moveTo(x + 24, gy);
      ctx.lineTo(x + w - 24, gy);
      ctx.stroke();
    }
    // Red margin line along left edge of clipboard pad
    ctx.strokeStyle = 'rgba(200, 72, 54, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 30, y + 26);
    ctx.lineTo(x + 30, y + h - 24);
    ctx.stroke();
    ctx.restore();

    // Brushed-steel top spring clamp
    const clipW = 136;
    const clipX = x + (w - clipW) * 0.5;
    const clipY = y - 16;
    drawRoundedRect(ctx, clipX, clipY + 4, clipW, 38, 10, 'rgba(20,10,4,0.34)');
    const metal = ctx.createLinearGradient(0, clipY, 0, clipY + 34);
    metal.addColorStop(0, '#E2E8F0');
    metal.addColorStop(0.5, '#94A3B8');
    metal.addColorStop(1, '#475569');
    drawRoundedRect(ctx, clipX, clipY, clipW, 34, 10, metal, '#1E293B', 3);
    drawRoundedRect(ctx, clipX + 26, clipY - 10, clipW - 52, 18, 9, '#CBD5E1', '#1E293B', 2.5);
    ctx.save();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(x + w * 0.5, clipY - 1, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(clipX + 18, clipY + 17, 3.8, 0, Math.PI * 2);
    ctx.arc(clipX + clipW - 18, clipY + 17, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (variant === 'trophy_cabinet') {
    // Deep roasted mahogany cabinet with antique gold filigree border & dark velvet interior
    const mahog = ctx.createLinearGradient(x, y, x, y + h);
    mahog.addColorStop(0, '#4E2414');
    mahog.addColorStop(0.5, '#34160B');
    mahog.addColorStop(1, '#260E07');
    drawRoundedRect(ctx, x, y, w, h, 26, mahog, '#160703', 4.5);

    // Antique gold outer filigree frame
    drawRoundedRect(ctx, x + 8, y + 8, w - 16, h - 16, 20, undefined, '#E8B84B', 2.6);

    // Warm dark velvet inner showcase cavity
    const velvet = ctx.createLinearGradient(x, y + 16, x, y + h - 16);
    velvet.addColorStop(0, '#3F2316');
    velvet.addColorStop(1, '#2B160D');
    drawRoundedRect(ctx, x + 14, y + 14, w - 28, h - 28, 16, velvet, '#A67C2D', 2);

    // Brass corner flourishes
    ctx.save();
    ctx.fillStyle = '#F5CE62';
    ctx.strokeStyle = '#3B1C06';
    ctx.lineWidth = 1.4;
    const corners = [
      [x + 18, y + 18],
      [x + w - 18, y + 18],
      [x + 18, y + h - 18],
      [x + w - 18, y + h - 18],
    ];
    for (let i = 0; i < corners.length; i += 1) {
      drawStarPath(ctx, corners[i][0], corners[i][1], 4, 6.5, 2.5);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (variant === 'chili_alert') {
    // Charcoal-iron & spicy crimson warning frame with diagonal hazard trim
    const iron = ctx.createLinearGradient(x, y, x, y + h);
    iron.addColorStop(0, '#4A1818');
    iron.addColorStop(1, '#290B0B');
    drawRoundedRect(ctx, x, y, w, h, 26, iron, '#160404', 4.5);

    // Glowing ember rim
    drawRoundedRect(ctx, x + 5, y + 5, w - 10, h - 10, 22, undefined, accent, 3);

    // Warm parchment-tinted alert face inside dark iron trim
    const face = ctx.createLinearGradient(x, y + 20, x, y + h - 20);
    face.addColorStop(0, '#FFF1E6');
    face.addColorStop(1, '#F5CEBC');
    drawRoundedRect(ctx, x + 13, y + 22, w - 26, h - 44, 16, face, '#991B1B', 2.4);

    // Diagonal caution stripes across top & bottom iron bars
    ctx.save();
    for (const barY of [y + 8, y + h - 18]) {
      roundedRectPath(ctx, x + 22, barY, w - 44, 10, 4);
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(x + 22, barY, w - 44, 10);
      ctx.fillStyle = '#FACC15';
      for (let sx = x + 10; sx < x + w; sx += 24) {
        ctx.beginPath();
        ctx.moveTo(sx, barY + 10);
        ctx.lineTo(sx + 10, barY);
        ctx.lineTo(sx + 20, barY);
        ctx.lineTo(sx + 10, barY + 10);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  if (variant === 'chalkboard') {
    // Hanging dark slate-green warung chalkboard with twin twine suspension ropes
    ctx.save();
    ctx.strokeStyle = '#C99C67';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 48, y + 4);
    ctx.lineTo(x + 76, y - 34);
    ctx.moveTo(x + w - 48, y + 4);
    ctx.lineTo(x + w - 76, y - 34);
    ctx.stroke();
    ctx.fillStyle = '#F2C14E';
    ctx.strokeStyle = '#3A1806';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + 48, y + 12, 5, 0, Math.PI * 2);
    ctx.arc(x + w - 48, y + 12, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const frame = ctx.createLinearGradient(x, y, x, y + h);
    frame.addColorStop(0, '#9B6032');
    frame.addColorStop(1, '#583015');
    drawRoundedRect(ctx, x, y, w, h, 24, frame, '#261005', 4.5);

    const slate = ctx.createLinearGradient(x, y + 14, x, y + h - 14);
    slate.addColorStop(0, '#2B4236');
    slate.addColorStop(1, '#1B2C24');
    drawRoundedRect(ctx, x + 14, y + 14, w - 28, h - 28, 16, slate, '#15201A', 2.4);

    // Subtle chalk-dust inner border
    ctx.save();
    roundedRectPath(ctx, x + 22, y + 22, w - 44, h - 44, 12);
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.24)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  if (variant === 'receipt') {
    // Crisp cream warung serving receipt with serrated top & bottom edges
    const toothW = 16;
    const teeth = Math.max(8, Math.round(w / toothW));
    const step = w / teeth;

    const traceReceipt = (offY: number) => {
      ctx.beginPath();
      ctx.moveTo(x, y + 10 + offY);
      for (let i = 0; i < teeth; i += 1) {
        ctx.lineTo(x + i * step + step * 0.5, y + offY);
        ctx.lineTo(x + (i + 1) * step, y + 10 + offY);
      }
      ctx.lineTo(x + w, y + h - 10 + offY);
      for (let i = teeth - 1; i >= 0; i -= 1) {
        ctx.lineTo(x + i * step + step * 0.5, y + h + offY);
        ctx.lineTo(x + i * step, y + h - 10 + offY);
      }
      ctx.closePath();
    };

    ctx.save();
    traceReceipt(8);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.fill();

    const paper = ctx.createLinearGradient(x, y, x, y + h);
    paper.addColorStop(0, '#FFFDF5');
    paper.addColorStop(1, '#F2E3BF');
    traceReceipt(0);
    ctx.fillStyle = paper;
    ctx.fill();
    ctx.strokeStyle = '#5D3518';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Inner dashed sepia receipt trim
    roundedRectPath(ctx, x + 14, y + 18, w - 28, h - 36, 12);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.52;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  // Default: 'warung' — walnut frame, cream parchment, brass rivets & scalloped awning
  const wood = ctx.createLinearGradient(x, y, x, y + h);
  wood.addColorStop(0, '#854A24');
  wood.addColorStop(1, '#4C2610');
  drawRoundedRect(ctx, x, y, w, h, 26, wood, '#261005', 4.5);

  const paper = ctx.createLinearGradient(x, y + 12, x, y + h - 12);
  paper.addColorStop(0, '#FCF2DA');
  paper.addColorStop(1, '#ECD6AA');
  drawRoundedRect(ctx, x + 11, y + 11, w - 22, h - 22, 19, paper, '#B5813D', 2.5);

  ctx.save();
  ctx.strokeStyle = 'rgba(138, 86, 36, 0.08)';
  ctx.lineWidth = 1.5;
  for (let gy = y + 36; gy < y + h - 28; gy += 28) {
    ctx.beginPath();
    ctx.moveTo(x + 22, gy);
    ctx.lineTo(x + w - 22, gy);
    ctx.stroke();
  }
  roundedRectPath(ctx, x + 19, y + 19, w - 38, h - 38, 14);
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.52;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#F2C14E';
  ctx.strokeStyle = '#3A1806';
  ctx.lineWidth = 1.4;
  const rivets = [
    [x + 15, y + h - 15],
    [x + w - 15, y + h - 15],
    [x + 15, y + 15],
    [x + w - 15, y + 15],
  ];
  for (let i = 0; i < rivets.length; i += 1) {
    ctx.beginPath();
    ctx.arc(rivets[i][0], rivets[i][1], 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  drawWarungAwning(ctx, x - 6, y - 16, w + 12, 46, uiAtlas);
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

  ctx.font = fontSpec(900, 18);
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
