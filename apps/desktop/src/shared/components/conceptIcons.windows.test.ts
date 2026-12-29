// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { Microphone, TextCursorInput } from '@goodboy/ui/icons';
import { CONCEPT_ICONS } from './conceptIcons';

vi.hoisted(() => {
  Object.defineProperty(globalThis.navigator, 'userAgent', {
    configurable: true,
    get: () => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
  });
});

describe('the icons on Windows', () => {
  it('draws Fido as typed text, since nobody can talk to it there', () => {
    expect(CONCEPT_ICONS.voice).toBe(TextCursorInput);
  });

  it('draws no concept with a microphone', () => {
    expect(Object.values(CONCEPT_ICONS)).not.toContain(Microphone);
  });

  it('gives Fido a glyph no other concept has', () => {
    const owners = Object.entries(CONCEPT_ICONS).filter(([, glyph]) => glyph === TextCursorInput);
    expect(owners.map(([concept]) => concept)).toEqual(['voice']);
  });
});
