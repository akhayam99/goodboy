// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { DecodingText } from '../components/DecodingText';
import { DECODE_GLYPHS } from '../decodeGlyphs';

type MotionParams = {
  readonly isReduced: boolean;
};

const reduceMotion = ({ isReduced }: MotionParams) => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: isReduced && query === '(prefers-reduced-motion: reduce)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
};

const glyphsIn = (container: HTMLElement): string =>
  container.querySelector('[data-decoding-glyphs]')?.textContent ?? '';

const lettersIn = (container: HTMLElement): string =>
  container.querySelector('[data-decoding-letters]')?.textContent ?? '';

const live = (container: HTMLElement): HTMLElement => {
  const node = container.querySelector<HTMLElement>('[aria-live="polite"]');
  if (node === null) {
    throw new Error('no live region');
  }
  return node;
};

const allGlyphs = new Set(Array.from(DECODE_GLYPHS));

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setInterval',
      'clearInterval',
      'performance',
    ],
  });
  reduceMotion({ isReduced: false });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('DecodingText', () => {
  it('draws pending glyphs from the fixed set and never a letter, only while voiced', () => {
    const { container, rerender } = render(
      <DecodingText committed="apri la" pendingCount={3} isFinal={false} isVoiced />,
    );
    const glyphs = glyphsIn(container).replace(/ /g, '');
    expect(glyphs.length).toBeGreaterThan(0);
    expect(Array.from(glyphs).every((glyph) => allGlyphs.has(glyph))).toBe(true);
    expect(glyphsIn(container)).not.toMatch(/[a-z0-9]/i);

    rerender(
      <DecodingText committed="apri la" pendingCount={3} isFinal={false} isVoiced={false} />,
    );
    expect(glyphsIn(container)).toBe('');
  });

  it('draws one group at least while voiced, and none once the phrase is final', () => {
    const { container, rerender } = render(
      <DecodingText committed="" pendingCount={0} isFinal={false} isVoiced />,
    );
    expect(glyphsIn(container).length).toBeGreaterThan(0);
    rerender(<DecodingText committed="apri la sessione" pendingCount={2} isFinal isVoiced />);
    expect(glyphsIn(container)).toBe('');
  });

  it('reads only committed letters to a screen reader and hides the glyphs', () => {
    const { container } = render(
      <DecodingText committed="apri la" pendingCount={4} isFinal={false} isVoiced />,
    );
    expect(live(container).getAttribute('aria-live')).toBe('polite');
    expect(container.querySelector('[data-decoding-glyphs]')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
    expect(live(container).textContent).toContain('apri la');
  });

  it('decodes newly committed words from glyphs to letters, left to right', () => {
    const { container, rerender } = render(
      <DecodingText committed="apri" pendingCount={2} isFinal={false} isVoiced />,
    );
    rerender(<DecodingText committed="apri la sessione" pendingCount={0} isFinal isVoiced />);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    const mid = lettersIn(container);
    expect(mid).toHaveLength(' la sessione'.length);
    expect(mid).not.toBe(' la sessione');
    expect(container.querySelector('[data-decoding-letters]')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(lettersIn(container)).toBe('');
    expect(live(container).textContent).toBe('apri la sessione');
  });

  it('lets a final replace a committed word plainly', () => {
    const { container, rerender } = render(
      <DecodingText committed="apri la sezione" pendingCount={0} isFinal={false} isVoiced />,
    );
    rerender(<DecodingText committed="apri la sessione" pendingCount={0} isFinal isVoiced />);
    expect(live(container).textContent).toBe('apri la sessione');
  });

  it('skips the scramble under reduced motion and fades the words in', () => {
    reduceMotion({ isReduced: true });
    const { container, rerender } = render(
      <DecodingText committed="apri" pendingCount={2} isFinal={false} isVoiced />,
    );
    rerender(<DecodingText committed="apri la sessione" pendingCount={0} isFinal isVoiced />);
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(lettersIn(container)).toBe('');
    expect(live(container).textContent).toBe('apri la sessione');
    expect(live(container).querySelector('.animate-fade-in')).not.toBeNull();
  });
});
