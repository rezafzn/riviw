import { tokens } from '../tokens';

describe('tokens', () => {
  it('uses Lato as the single font family', () => {
    expect(tokens.fontFamily).toContain('Lato');
  });

  it('keeps Document sheet radius sharp at 0px while controls are rounded', () => {
    expect(tokens.radius.none).toBe('0px');
    expect(tokens.radius.control).toBe('8px');
    expect(tokens.radius.prompt).toBe('24px');
  });

  it('defines forest-green brand and risk highlight colors', () => {
    expect(tokens.colors.brand.primary).toBe('#01372d');
    expect(tokens.colors.surface.mint).toBe('#e3f1ec');
    expect(tokens.colors.surface.risk).toBe('#ffdad4');
  });
});
