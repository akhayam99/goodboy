import { describe, expect, it } from 'vitest';
import { EDGE_PX } from './paneRhythm';

describe('pane rhythm', () => {
  it('lets a row fill reach half the page inset past the text, so it never touches the pane', () => {
    expect(EDGE_PX.rowBleed * 2).toBe(EDGE_PX.text);
  });
});
