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
