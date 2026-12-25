import { describe, expect, it } from 'vitest';
import { parsePreferredLanguage } from './preferredLanguages';

describe('parsePreferredLanguage', () => {
  it('reads a known code', () => {
    expect(parsePreferredLanguage({ raw: 'it' })).toBe('it');
  });

  it('treats a missing or unknown value as Auto', () => {
    expect(parsePreferredLanguage({ raw: null })).toBeNull();
    expect(parsePreferredLanguage({ raw: undefined })).toBeNull();
    expect(parsePreferredLanguage({ raw: 'xx' })).toBeNull();
  });
});
