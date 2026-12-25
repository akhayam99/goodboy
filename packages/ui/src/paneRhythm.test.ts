import { describe, expect, it } from 'vitest';
import { EDGE_PX } from './paneRhythm';

describe('pane rhythm', () => {
  it('puts the column edges on the page inset and the card padding', () => {
    expect((EDGE_PX.text - EDGE_PX.cardBleed) % 8).toBe(0);
  });
});
