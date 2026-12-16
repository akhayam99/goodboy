// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { brandId, type VoiceThreadRecord, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { VoiceHistoryEntry } from '../../../../store/slices/voice/state';
import { NAMES } from '../../../../shared/utils/names';
import { EarlierList } from './EarlierList';

const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const MINUTE = 60_000;

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ currentWorkspaceId: NORTHWIND, currentSessionId: null });
});

afterEach(cleanup);

type EntryParams = {
  readonly id: string;
  readonly said: string;
  readonly ago: number;
};

const entryOf = ({ id, said, ago }: EntryParams): VoiceHistoryEntry => ({
  id,
  said,
  language: 'en',
  source: 'typed',
  outcome: 'Done',
  status: 'done',
  steps: [],
  createdAt: new Date(Date.now() - ago * MINUTE).toISOString(),
});

type TopicParams = {
  readonly id: string;
  readonly from: number;
  readonly to: number;
  readonly summary: string;
  readonly focusLabel?: string;
};

const topicOf = ({ id, from, to, summary, focusLabel }: TopicParams): VoiceThreadRecord => ({
  id,
  workspaceId: NORTHWIND,
  startedAt: new Date(Date.now() - from * MINUTE).toISOString(),
  lastAt: new Date(Date.now() - to * MINUTE).toISOString(),
  summary,
  focus: focusLabel === undefined ? [] : [{ kind: 'task', id: 'linear:lin-42', label: focusLabel }],
  turns: [],
});

type ListParams = {
  readonly entries: ReadonlyArray<VoiceHistoryEntry>;
};

const renderList = ({ entries }: ListParams) =>
  render(<EarlierList entries={entries} ports={voiceTestKit({ store }).ports} />);

const earlier = () => screen.getByRole('region', { name: NAMES.earlierVoiceCommands });

describe('earlier commands by topic', () => {
  const ENTRIES = [
    entryOf({ id: 'p3', said: 'is its PR green', ago: 2 }),
    entryOf({ id: 'p2', said: 'what is the status of the appointments card', ago: 3 }),
    entryOf({ id: 'p1', said: 'mark the rounding one', ago: 120 }),
  ];

  it('shows a divider per topic, the live one by what it is about, the old one by its summary', () => {
    const live = topicOf({
      id: 't2',
      from: 3,
      to: 2,
      summary: '',
      focusLabel: 'New appointments card',
    });
    const old = topicOf({ id: 't1', from: 125, to: 119, summary: 'Marked the rounding session.' });
    store.setState({ voiceThread: live, voiceTopics: [live, old] });

    renderList({ entries: ENTRIES });

    const dividers = earlier().querySelectorAll('[data-voice-topic-divider]');
    expect(
      [...dividers].map((divider) => divider.getAttribute('data-voice-topic-divider')),
    ).toEqual(['live', 'past']);
    expect(within(earlier()).getByText('Talking about: New appointments card')).toBeTruthy();
    expect(within(earlier()).getByText('Marked the rounding session.')).toBeTruthy();
    expect(within(earlier()).getByText('“is its PR green”')).toBeTruthy();
    expect(within(earlier()).queryByText('“mark the rounding one”')).toBeNull();
  });

  it('shows the rows of an old topic when its divider is clicked', () => {
    const live = topicOf({ id: 't2', from: 3, to: 2, summary: '', focusLabel: 'Acme keys' });
    const old = topicOf({ id: 't1', from: 125, to: 119, summary: 'Marked the rounding session.' });
    store.setState({ voiceThread: live, voiceTopics: [live, old] });
    renderList({ entries: ENTRIES });

    fireEvent.click(within(earlier()).getByRole('button', { name: /Marked the rounding session/ }));

    expect(within(earlier()).getByText('“mark the rounding one”')).toBeTruthy();
    expect(within(earlier()).queryByText('“is its PR green”')).toBeNull();
  });

  it('names a topic without a summary by its first phrase', () => {
    const old = topicOf({ id: 't1', from: 125, to: 119, summary: '' });
    store.setState({ voiceThread: old, voiceTopics: [old] });

    renderList({ entries: ENTRIES });

    expect(within(earlier()).getByRole('button', { name: /mark the rounding one/ })).toBeTruthy();
  });
});
