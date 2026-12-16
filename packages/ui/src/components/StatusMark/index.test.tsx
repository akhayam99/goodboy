// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { StatusMark } from './index';

afterEach(cleanup);

type ShareParams = {
  readonly part: number;
  readonly whole: number;
};

const degreesOf = ({ part, whole }: ShareParams): string | null => {
  render(<StatusMark mark={{ kind: 'share', part, whole }} label={`${part} of ${whole} merged`} />);
  const mark = screen.getByRole('img', { name: `${part} of ${whole} merged` });
  return mark.querySelector('[data-share-disc]')?.getAttribute('data-share-degrees') ?? null;
};

describe('the merged share disc', () => {
  it('fills a wedge to the merged share from twelve o clock', () => {
    expect(degreesOf({ part: 1, whole: 2 })).toBe('180');
    cleanup();
    expect(degreesOf({ part: 1, whole: 3 })).toBe('120');
    cleanup();
    expect(degreesOf({ part: 2, whole: 3 })).toBe('240');
  });

  it('never reads as empty or full', () => {
    expect(degreesOf({ part: 1, whole: 10 })).toBe('45');
    cleanup();
    expect(degreesOf({ part: 9, whole: 10 })).toBe('315');
  });
});
