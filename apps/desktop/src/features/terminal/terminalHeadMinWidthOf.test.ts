import { describe, expect, it } from 'vitest';
import { terminalHeadMinWidthOf } from './terminalHeadMinWidthOf';
import { terminalTabWidthOf } from './terminalTabWidthOf';

describe('the least width a terminal panel head keeps for its tabs', () => {
  it('holds one tab at the floor and the plus in the first panel', () => {
    expect(terminalHeadMinWidthOf({ hasNewTab: true })).toBe(128);
  });

  it('drops the plus slot in the other panels', () => {
    expect(terminalHeadMinWidthOf({ hasNewTab: false })).toBe(100);
  });

  it('fits the first tab at the width the strip gives it', () => {
    const head = terminalHeadMinWidthOf({ hasNewTab: true });

    expect(terminalTabWidthOf({ head, count: 1 })).toBeGreaterThanOrEqual(96);
  });
});
