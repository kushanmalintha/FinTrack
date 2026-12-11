import { contrastRatio } from '@/domain/contrast';
import { CATEGORY_COLOR_KEYS, themes } from '../tokens';

describe('theme tokens', () => {
  it('defines the same color keys in light and dark', () => {
    expect(Object.keys(themes.dark.colors).sort()).toEqual(Object.keys(themes.light.colors).sort());
  });

  it('defines every category color key in both themes', () => {
    for (const key of CATEGORY_COLOR_KEYS) {
      expect(themes.light.category[key]).toMatch(/^#[0-9A-F]{6}$/i);
      expect(themes.dark.category[key]).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });

  it('uses a different background in each theme', () => {
    expect(themes.light.colors.background).not.toBe(themes.dark.colors.background);
  });
});

// NFR-005: text needs 4.5:1; icons and large graphics need 3:1.
describe('theme contrast', () => {
  for (const name of ['light', 'dark'] as const) {
    const { colors, category } = themes[name];
    // `surfaceSelected` holds only icon badges, the progress track and selected rows of plain text.
    const backgrounds = { background: colors.background, surface: colors.surface };

    for (const text of [
      'text',
      'textSecondary',
      'primary',
      'income',
      'expense',
      'warning',
      'danger',
    ] as const) {
      for (const [bgName, bg] of Object.entries(backgrounds)) {
        it(`${name}: ${text} text on ${bgName} is at least 4.5:1`, () => {
          expect(contrastRatio(colors[text], bg)).toBeGreaterThanOrEqual(4.5);
        });
      }
    }

    for (const text of ['text', 'textSecondary'] as const) {
      it(`${name}: ${text} text on the selected surface is at least 4.5:1`, () => {
        expect(contrastRatio(colors[text], colors.surfaceSelected)).toBeGreaterThanOrEqual(4.5);
      });
    }

    it(`${name}: button text on the primary colour is at least 4.5:1`, () => {
      expect(contrastRatio(colors.onPrimary, colors.primary)).toBeGreaterThanOrEqual(4.5);
    });

    for (const key of CATEGORY_COLOR_KEYS) {
      it(`${name}: category colour ${key} is at least 3:1 on the background, surface and icon badge`, () => {
        expect(contrastRatio(category[key], colors.background)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(category[key], colors.surface)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(category[key], colors.surfaceSelected)).toBeGreaterThanOrEqual(3);
      });
    }
  }
});
