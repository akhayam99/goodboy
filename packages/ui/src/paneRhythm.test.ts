import { describe, expect, it } from 'vitest';
import { EDGE_PX, PANE_GROUPS_GAP_PX, SPACE_PX } from './paneRhythm';

describe('pane rhythm', () => {
  it('reads the pane gap from the mirror', () => {
    expect(PANE_GROUPS_GAP_PX).toBe(SPACE_PX.section);
  });

  it('puts the column edges on the page inset and the card padding', () => {
    expect(EDGE_PX.text).toBe(SPACE_PX.inset);
    expect(EDGE_PX.actionsEnd).toBe(SPACE_PX.inset);
    expect(EDGE_PX.cardBleed).toBe(SPACE_PX.default);
    expect((EDGE_PX.text - EDGE_PX.cardBleed) % 8).toBe(0);
  });
});
