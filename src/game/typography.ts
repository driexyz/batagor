let activeFontFamily =
  '"BatagorDisplay", "Trebuchet MS", "Arial Rounded MT Bold", "Helvetica Neue", sans-serif';

export function setGameFontFamily(primary: string): void {
  const clean = primary.trim();
  if (!clean) return;
  const quoted = clean.includes(' ') || clean.includes('-') ? `"${clean}"` : clean;
  activeFontFamily = `${quoted}, "BatagorDisplay", "Trebuchet MS", "Arial Rounded MT Bold", "Helvetica Neue", sans-serif`;
}

export function getFontFamily(): string {
  return activeFontFamily;
}

export function fontSpec(weight: number, size: number): string {
  return `${weight} ${size}px ${activeFontFamily}`;
}
