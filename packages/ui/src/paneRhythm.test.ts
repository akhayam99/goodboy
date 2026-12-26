import { describe, expect, it } from 'vitest';
import { EDGE_PX, PANE_RHYTHM } from './paneRhythm';

describe('pane rhythm', () => {
  it('lets a row fill reach half the page inset past the text, so it never touches the pane', () => {
    expect(EDGE_PX.rowBleed * 2).toBe(EDGE_PX.text);
  });

  it('gives a Board lane a gap and no box of its own', () => {
    expect(PANE_RHYTHM.board.lane).toBe('gap-tight');
  });
});
