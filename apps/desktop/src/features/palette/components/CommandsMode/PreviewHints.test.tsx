// @vitest-environment happy-dom

import { Inbox } from '@goodboy/ui/icons';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { PreviewHints } from './PreviewHints';
import type { PaletteEntry } from '../../types';

const { platform } = vi.hoisted(() => ({ platform: { current: 'darwin' as 'darwin' | 'linux' } }));

vi.mock('../../../../shared/platform', () => ({ currentPlatform: () => platform.current }));

afterEach(() => {
  cleanup();
  platform.current = 'darwin';
});

const entry: PaletteEntry = {
  key: 'session:payout',
  label: 'Payout export',
  kind: 'session',
  group: null,
  icon: Inbox,
  run: () => undefined,
};

const props = { entry, isActionsLevel: false, allLabel: 'Open all sessions', hasOtherModes: false };

const hintsOf = (): ReadonlyArray<string | null> =>
  screen.getAllByRole('listitem').map((item) => item.textContent);

describe('PreviewHints', () => {
  it('spells the keys with the mac glyphs, one cap each, with Close last', () => {
    render(<PreviewHints {...props} />);

    expect(hintsOf()).toEqual(['↵Open', '⌘↵Open all sessions', 'escClose']);
    screen.getAllByRole('listitem').forEach((item) => {
      expect(item.querySelector('kbd')?.getAttribute('data-look')).toBe('cap');
    });
  });

  it('spells the keys as words off the mac', () => {
    platform.current = 'linux';
    render(<PreviewHints {...props} />);

    expect(hintsOf()).toEqual(['EnterOpen', 'Ctrl+EnterOpen all sessions', 'escClose']);
  });

  it('keeps Close and the tab to Search when no row is picked', () => {
    render(<PreviewHints {...props} entry={null} allLabel={null} hasOtherModes />);

    expect(hintsOf()).toEqual(['⇥Search', 'escClose']);
  });

  it('offers Back, not Close, inside the actions of a row', () => {
    render(<PreviewHints {...props} isActionsLevel allLabel={null} hasOtherModes />);

    expect(hintsOf()).toEqual(['↵Open', '←Back']);
  });
});
