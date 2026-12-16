import { describe, expect, it } from 'vitest';
import { paneFitSentenceOf } from '../pane/paneFitSentenceOf';

describe('the sentence for a place that does not fit', () => {
  it('names the Terminal only when it is open', () => {
    const open = paneFitSentenceOf({ fit: 'narrow', isTerminalOpen: true, isSidebarShown: false });
    const closed = paneFitSentenceOf({
      fit: 'narrow',
      isTerminalOpen: false,
      isSidebarShown: false,
    });

    expect(open).toBe('Close the Terminal to make room.');
    expect(closed).not.toContain('Terminal');
  });

  it('names the sidebar only when it is shown', () => {
    const shown = paneFitSentenceOf({ fit: 'narrow', isTerminalOpen: false, isSidebarShown: true });
    const hidden = paneFitSentenceOf({
      fit: 'narrow',
      isTerminalOpen: false,
      isSidebarShown: false,
    });

    expect(shown).toBe('Hide the sidebar to make room.');
    expect(hidden).not.toContain('sidebar');
  });

  it('offers both when both are in the way', () => {
    expect(paneFitSentenceOf({ fit: 'narrow', isTerminalOpen: true, isSidebarShown: true })).toBe(
      'Hide the sidebar or close the Terminal to make room.',
    );
  });

  it('leaves the other refusals as they are', () => {
    const hints = { isTerminalOpen: true, isSidebarShown: true } as const;

    expect(paneFitSentenceOf({ fit: 'rowFull', ...hints })).toContain('Three sessions');
    expect(paneFitSentenceOf({ fit: 'columnFull', ...hints })).toContain('Two sessions');
    expect(paneFitSentenceOf({ fit: 'full', ...hints })).toContain('Four sessions');
    expect(paneFitSentenceOf({ fit: 'short', ...hints })).not.toContain('Terminal');
  });
});
