// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { brandId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../../../store/storyHarness';
import type { VoiceTurnEntry } from '../../../../../store/slices/voice/state';
import { turnsStateOf } from '../../../turnsStateOf';
import { NAMES } from '../../../../../shared/utils/names';
import { turnEntryOf } from '../../../turnEntryOf';
import { EarlierList } from '.';

const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const ACME = brandId<WorkspaceId>({ value: 'ws-acme' });
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 18, 12, 0, 0));
  await resetStoryStore();
  store.setState({ currentWorkspaceId: NORTHWIND, currentSessionId: null });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

type EntryParams = {
  readonly id: string;
  readonly said: string;
  readonly ago: number;
  readonly languages?: ReadonlyArray<string>;
  readonly outcome?: string;
  readonly workspaceId?: WorkspaceId | null;
};

const entryOf = ({
  id,
  said,
  ago,
  languages = ['en'],
  outcome = 'Done',
  workspaceId = NORTHWIND,
}: EntryParams): VoiceTurnEntry =>
  turnEntryOf({
    id,
    said,
    languages,
    workspaceId,
    source: 'typed',
    outcome,
    status: 'done',
    steps: [],
    createdAt: new Date(Date.now() - ago).toISOString(),
  });

const seed = ({ entries }: { readonly entries: ReadonlyArray<VoiceTurnEntry> }): void => {
  store.setState(turnsStateOf({ entries }));
};

const renderList = () => render(<EarlierList ports={voiceTestKit({ store }).ports} />);

const earlier = () => screen.getByRole('region', { name: NAMES.earlierVoiceCommands });

const rowsText = () =>
  [...earlier().querySelectorAll('[data-voice-history]')].map(
    (row) => row.querySelector('.truncate')?.textContent,
  );

const entriesOf = () => [
  entryOf({ id: 'p3', said: 'is its PR green', ago: 2 * MINUTE, outcome: 'payments-api is green' }),
  entryOf({
    id: 'p2',
    said: 'archivia le sessioni di notify-relay',
    ago: 3 * MINUTE,
    languages: ['it'],
    outcome: '3 sessions archived',
  }),
  entryOf({ id: 'p1', said: 'mark the rounding one', ago: DAY + 5 * MINUTE }),
  entryOf({ id: 'other', said: 'a phrase of Acme', ago: 4 * MINUTE, workspaceId: ACME }),
  entryOf({ id: 'old', said: 'open the board', ago: 9 * DAY, workspaceId: null }),
];

describe('earlier phrases of the Voice page', () => {
  it('lists this workspace by day and puts rows with no workspace under Before Goodboy', () => {
    seed({ entries: entriesOf() });
    renderList();

    expect(rowsText()).toEqual([
      '“is its PR green”',
      '“archivia le sessioni di notify-relay”',
      '“mark the rounding one”',
      '“open the board”',
    ]);
    expect(within(earlier()).queryByText('“a phrase of Acme”')).toBeNull();
    const groups = within(earlier())
      .getAllByTestId('earlier-group')
      .map((group) => group.textContent);
    expect(groups).toEqual(['Today', 'Yesterday', 'Before Goodboy']);
  });

  it('searches the said text and the outcome', () => {
    seed({ entries: entriesOf() });
    renderList();
    const search = within(earlier()).getByRole('searchbox', { name: NAMES.searchEarlier });

    fireEvent.change(search, { target: { value: 'ARCHIVED' } });
    expect(rowsText()).toEqual(['“archivia le sessioni di notify-relay”']);

    fireEvent.change(search, { target: { value: 'rounding' } });
    expect(rowsText()).toEqual(['“mark the rounding one”']);

    fireEvent.change(search, { target: { value: 'nothing like this' } });
    expect(rowsText()).toEqual([]);
    within(earlier()).getByText('Nothing matches “nothing like this”.');
  });

  it('filters by the language of the phrase', () => {
    seed({ entries: entriesOf() });
    renderList();

    fireEvent.click(within(earlier()).getByRole('tab', { name: 'Italian' }));
    expect(rowsText()).toEqual(['“archivia le sessioni di notify-relay”']);

    fireEvent.click(within(earlier()).getByRole('tab', { name: 'All' }));
    expect(rowsText()).toHaveLength(4);
  });

  it('shows nothing when there is nothing earlier', () => {
    seed({ entries: [] });
    renderList();

    expect(screen.queryByRole('region', { name: NAMES.earlierVoiceCommands })).toBeNull();
  });
});

describe('clear conversation', () => {
  it('asks inline first and deletes nothing until it is confirmed', () => {
    seed({ entries: entriesOf() });
    const clear = vi.fn(async () => true);
    store.setState({ clearVoiceTurns: clear });
    renderList();

    fireEvent.click(within(earlier()).getByRole('button', { name: NAMES.clearConversation }));
    const ask = within(earlier()).getByTestId('clear-conversation');
    expect(clear).not.toHaveBeenCalled();

    fireEvent.click(within(ask).getByRole('button', { name: 'Keep' }));
    expect(within(earlier()).queryByTestId('clear-conversation')).toBeNull();
    expect(clear).not.toHaveBeenCalled();
  });

  it('names this workspace when it clears', async () => {
    seed({ entries: entriesOf() });
    const clear = vi.fn(async () => true);
    store.setState({ clearVoiceTurns: clear });
    renderList();

    fireEvent.click(within(earlier()).getByRole('button', { name: NAMES.clearConversation }));
    fireEvent.click(
      within(within(earlier()).getByTestId('clear-conversation')).getByRole('button', {
        name: NAMES.clearConversation,
      }),
    );

    await vi.waitFor(() => expect(clear).toHaveBeenCalledWith({ workspaceId: NORTHWIND }));
  });
});
