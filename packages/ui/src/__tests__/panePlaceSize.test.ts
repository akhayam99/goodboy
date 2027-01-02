import { describe, expect, it } from 'vitest';
import { paneFitOf } from '../pane/paneFitOf';
import { paneMinWidthOf } from '../pane/paneMinWidthOf';
import type { PaneNode } from '../pane/paneTree';

const beside = (id: string): PaneNode => ({
  kind: 'split',
  axis: 'row',
  weights: [0.5, 0.5],
  children: [
    { kind: 'leaf', id: 'ledger-core' },
    { kind: 'leaf', id },
  ],
});

describe('a page beside a session', () => {
  it('needs more width than a session does', () => {
    expect(paneMinWidthOf({ tree: beside('notify-relay') })).toBe(808);
    expect(paneMinWidthOf({ tree: beside('@board') })).toBe(872);
  });

  it('fits as soon as each has its own minimum, with the session giving up room first', () => {
    expect(paneFitOf({ tree: beside('@board'), width: 872, height: 600 })).toBe('fits');
    expect(paneFitOf({ tree: beside('@board'), width: 871, height: 600 })).toBe('narrow');
  });
});
