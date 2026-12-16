// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { SKELETON_SHOW_AFTER_MS } from '@goodboy/ui';
import { Inbox } from '@goodboy/ui/icons';
import { CommandsList } from '.';

type ListProps = Parameters<typeof CommandsList>[0];

const noop = () => undefined;

type RenderParams = {
  readonly isLoaded: boolean;
  readonly noMatch?: ListProps['noMatch'];
  readonly sections?: ListProps['sections'];
};

const renderList = ({ isLoaded, noMatch = null, sections = [] }: RenderParams) => {
  const props: ListProps = {
    listRef: { current: null },
    listboxId: 'commands',
    maxHeight: 320,
    sections,
    selectedKey: null,
    isLoaded,
    gateKey: 'session:harborline',
    noMatch,
    notice: null,
    optionId: ({ id }) => id,
    onSelect: noop,
    onRun: noop,
  };
  return render(<CommandsList {...props} />);
};

const advance = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('CommandsList load state', () => {
  it('draws nothing before the skeleton delay and then a skeleton, never the empty state, while loading', () => {
    renderList({ isLoaded: false });

    expect(screen.queryByText('Nothing to do here yet')).toBeNull();
    expect(screen.queryByRole('status', { name: 'Loading commands' })).toBeNull();

    advance(SKELETON_SHOW_AFTER_MS - 10);
    expect(screen.queryByRole('status', { name: 'Loading commands' })).toBeNull();

    advance(20);

    expect(screen.getAllByRole('status', { name: 'Loading commands' })).toHaveLength(3);
    expect(screen.queryByText('Nothing to do here yet')).toBeNull();
  });

  it('draws the empty state at once when it is loaded and nothing matches', () => {
    renderList({ isLoaded: true });

    screen.getByText('Nothing to do here yet');
    expect(screen.queryByRole('status', { name: 'Loading commands' })).toBeNull();
  });
});

describe('CommandsList no match', () => {
  const askRow: ListProps['sections'][number]['rows'][number] = {
    item: {
      key: 'ask:chat',
      label: 'Ask in chat',
      kind: 'action',
      group: null,
      icon: Inbox,
      run: noop,
    },
    positions: [],
  };

  it('says what did not match, then the Ask rows under their title, then the Tab hint', () => {
    renderList({
      isLoaded: true,
      noMatch: { query: 'zzqx', hint: 'Press Tab to search messages, plans and issues.' },
      sections: [{ title: 'Ask instead', rows: [askRow] }],
    });

    const lines = screen.getAllByRole('presentation').map((line) => line.textContent);
    expect(lines).toEqual([
      'Nothing matches “zzqx”.',
      'Ask instead',
      'Press Tab to search messages, plans and issues.',
    ]);
    screen.getByRole('option', { name: 'Ask in chat' });
  });

  it('draws only the phrase when there is no Ask row and no hint', () => {
    renderList({ isLoaded: true, noMatch: { query: 'zzqx', hint: null } });

    screen.getByText('Nothing matches “zzqx”.');
    expect(screen.queryByText('Nothing to do here yet')).toBeNull();
    expect(screen.queryByRole('option')).toBeNull();
  });
});
