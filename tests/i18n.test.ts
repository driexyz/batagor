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
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i += 1) {
        entries.push({ key: `${fullKey}[${i}]`, value: value[i] });
      }
    } else if (value !== null && typeof value === 'object') {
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

  it('includes Sundanese combo callouts and serving greetings in both EN and ID bundles', () => {
    for (const locale of ['en', 'id'] as const) {
      const strings = getStrings(locale);
      expect(strings.comboMantap).toBe('MANTAP!');
      expect(strings.comboRaoseun).toBe('RAOS PISAN!');
      expect(strings.comboWareugPisan).toBe('WAREUG PISAN!');
      expect(strings.comboGaskeun).toBe('GASKEUN!');
      expect(strings.reviveTitle).toBe('KADÉ LADA!');
      expect(strings.cabaiTitle).toBe('KADÉ LADA!');
      expect(strings.boardNames.gedung_sate).toBe('Gedung Sate');
      expect(strings.landmarkTitles.gedung_sate).toBe('GEDUNG SATE');
    }
    expect(getStrings('id').gosongTitle).toBe('ADUH TUTUNG!');
    expect(getStrings('id').serveHeadline).toBe('SELAMAT MAKAN!');
    expect(getStrings('id').serveSubtitle.toLowerCase()).toContain('wilujeng tuang');
    expect(getStrings('en').serveHeadline).toBe('BON APPÉTIT!');
    expect(getStrings('en').serveSubtitle).toBe('Wilujeng Tuang!');
    expect(getStrings('en').portionGunung).toBe('BATAGOR EVEREST!');
    expect(getStrings('id').portionGunung).toBe('GUNUNG BATAGOR!');
    expect(getStrings('en').flexViewButton).toBe('FLEX VIEW');
    expect(getStrings('id').flexViewButton).toBe('PAMER PIRING');
    expect(formatTemplate(getStrings('id').mountainHeightCm, { cm: 85 })).toContain('85');
    expect(formatTemplate(getStrings('id').mountainHeightM, { m: '2.6' })).toContain('2.6');
    expect(formatTemplate(getStrings('en').mountainHeightCm, { cm: 85 })).toContain('85');
    expect(formatTemplate(getStrings('en').mountainHeightM, { m: '2.6' })).toContain('2.6');
    expect(getStrings('id').comedyTitles.cicak).toBe('BUNTUT CICAK!');
    expect(getStrings('id').comedyTitles.kecoa).toBe('KECOA TERBANG!!');
    expect(getStrings('id').comedyTitles.pesawat_kertas).toBe('PESAWAT KERTAS!');
    expect(getStrings('id').comedyTitles.garpu_somay).toBe('GARPU SOMAY!');
    expect(getStrings('id').comedyTitles.telor_mentah).toBe('TELOR MENTAH!');
    expect(getStrings('id').comedyTitles.sendal_jepit).toBe('SENDAL BOCIL!');
    expect(getStrings('en').comedyTitles.kecoa).toBe('FLYING ROACH!!');
    expect(formatTemplate(getStrings('id').platingComedyBadge, { n: 24 })).toBe(
      'ADA 24 BARANG NYASAR!',
    );
    expect(formatTemplate(getStrings('en').platingComedyShort, { n: 5 })).toBe('+5 PROPS');
    expect(getStrings('id').kuahTitle).toBe('SIOMAY KUKUS!');
    expect(getStrings('en').kuahTitle).toBe('WARM SIOMAY!');
    expect(getStrings('id').pareTitle).toBe('PAHIT PISAN!');
    expect(getStrings('en').pareTitle).toBe('SO BITTER!');
    expect(getStrings('id').bladeNames.gunting_gerobak).toBe('Gunting Gerobak');
    expect(getStrings('en').bladeNames.gunting_gerobak).toBe('Vendor Shears');
    for (const id of ['sudirman_cibadak', 'pasupati', 'lembang'] as const) {
      expect(getStrings('id').boardNames[id].length).toBeGreaterThan(0);
      expect(getStrings('en').landmarkTitles[id].length).toBeGreaterThan(0);
    }
    expect(getStrings('id').modeSaga).toBe('TUR BANDUNG');
    expect(getStrings('en').modeSaga).toBe('BANDUNG TOUR');
    expect(getStrings('id').sagaSheetStart).toBe('GASKEUN, MANG!');
    expect(getStrings('id').dailyTitle).toBe('MISI HARIAN');
    expect(getStrings('en').dailyTitle).toBe('DAILY MISSIONS');
    expect(getStrings('id').shareCardButton).toBe('KARTU PAMER');
    expect(getStrings('en').shareCardButton).toBe('FLEX CARD');
    expect(JSON.stringify(TRANSLATIONS).toLowerCase()).not.toContain('surabi');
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
    expect(formatTemplate(getStrings('en').comboWareugPisanSub, { n: 5 })).toBe('5× COMBO');
    expect(formatTemplate(getStrings('id').revisitToastEducation, { coins: 250 })).toBe(
      'Bonus Kembali: +250 Koin Kacang!',
    );
  });
});
