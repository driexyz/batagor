import { describe, expect, it } from 'vitest';
import {
  TRANSLATIONS,
  detectDefaultLocale,
  formatTemplate,
  getStrings,
} from '../src/game/i18n';

function collectLeafEntries(
  obj: Record<string, unknown>,
  prefix = '',
): Array<{ key: string; value: unknown }> {
  const entries: Array<{ key: string; value: unknown }> = [];
  for (const key of Object.keys(obj).sort()) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    const value = obj[key];
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      entries.push(...collectLeafEntries(value as Record<string, unknown>, fullKey));
    } else {
      entries.push({ key: fullKey, value });
    }
  }
  return entries;
}

describe('i18n EN/ID bundle parity', () => {
  it('has identical recursive keys and non-empty string values across EN and ID bundles', () => {
    const enEntries = collectLeafEntries(TRANSLATIONS.en as unknown as Record<string, unknown>);
    const idEntries = collectLeafEntries(TRANSLATIONS.id as unknown as Record<string, unknown>);

    expect(idEntries.map((e) => e.key)).toEqual(enEntries.map((e) => e.key));

    for (const entry of enEntries) {
      expect(typeof entry.value, `EN key "${entry.key}" should be a string`).toBe('string');
      expect((entry.value as string).trim().length, `EN key "${entry.key}" is empty`).toBeGreaterThan(0);
    }

    for (const entry of idEntries) {
      expect(typeof entry.value, `ID key "${entry.key}" should be a string`).toBe('string');
      expect((entry.value as string).trim().length, `ID key "${entry.key}" is empty`).toBeGreaterThan(0);
    }
  });

  it('includes Sundanese combo callouts in both EN and ID bundles', () => {
    for (const locale of ['en', 'id'] as const) {
      const strings = getStrings(locale);
      expect(strings.comboMantap).toBe('MANTAP!');
      expect(strings.comboRaoseun).toBe('RAOSEUN!');
      expect(strings.comboLadaPisan).toBe('LADA PISAN!');
      expect(strings.comboGaskeun).toBe('GASKEUN!');
    }
  });

  it('auto-detects locale correctly (id/in/ms/su -> id, others -> en)', () => {
    expect(detectDefaultLocale('id')).toBe('id');
    expect(detectDefaultLocale('id-ID')).toBe('id');
    expect(detectDefaultLocale('in')).toBe('id');
    expect(detectDefaultLocale('in-ID')).toBe('id');
    expect(detectDefaultLocale('ms')).toBe('id');
    expect(detectDefaultLocale('ms-MY')).toBe('id');
    expect(detectDefaultLocale('su')).toBe('id');
    expect(detectDefaultLocale('su-ID')).toBe('id');

    expect(detectDefaultLocale('en-US')).toBe('en');
    expect(detectDefaultLocale('ja')).toBe('en');
    expect(detectDefaultLocale('fr')).toBe('en');
    expect(detectDefaultLocale(undefined)).toBe('en');
    expect(detectDefaultLocale('')).toBe('en');
  });

  it('interpolates template placeholders cleanly', () => {
    expect(formatTemplate(getStrings('en').comboLadaPisanSub, { n: 5 })).toBe('5× COMBO');
    expect(formatTemplate(getStrings('id').revisitToastEducation, { coins: 250 })).toBe(
      'Bonus Kembali: +250 Koin Kacang!',
    );
  });
});
