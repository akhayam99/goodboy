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
import { cleanup, render, screen, within } from '@testing-library/react';
import { brandId, type VoiceThreadRecord, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../../../store/storyHarness';
import type { VoiceTurnEntry } from '../../../../../store/slices/voice/state';
import { NAMES } from '../../../../../shared/utils/names';
import { turnEntryOf } from '../../../turnEntryOf';
import { EarlierList } from '.';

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

const entryOf = ({ id, said, ago }: EntryParams): VoiceTurnEntry =>
  turnEntryOf({
    id,
    said,
    languages: ['en'],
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
  readonly entries: ReadonlyArray<VoiceTurnEntry>;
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

  it('shows a divider per topic with its time and what it was about, and every row', () => {
    const live = topicOf({
      id: 't2',
      from: 3,
      to: 2,
      summary: '',
      focusLabel: 'New appointments card',
    });
    const old = topicOf({
      id: 't1',
      from: 125,
      to: 119,
      summary: 'Marked the rounding session.',
      focusLabel: 'Rounding drift',
    });
    store.setState({ voiceThread: live, voiceTopics: [live, old] });

    renderList({ entries: ENTRIES });

    const dividers = [...earlier().querySelectorAll('[data-voice-topic-divider]')];
    expect(dividers.map((divider) => divider.getAttribute('data-voice-topic-divider'))).toEqual([
      'live',
      'past',
    ]);
    expect(dividers.map((divider) => divider.textContent)).toEqual([
      'NowTalking about: New appointments card',
      '1h agoTalked about: Rounding drift',
    ]);
    expect(within(earlier()).queryByText('Marked the rounding session.')).toBeNull();
    within(earlier()).getByText('“is its PR green”');
    within(earlier()).getByText('“mark the rounding one”');
  });

  it('has no button on a divider, so nothing filters or hides the rows', () => {
    const live = topicOf({ id: 't2', from: 3, to: 2, summary: '', focusLabel: 'Acme keys' });
    const old = topicOf({ id: 't1', from: 125, to: 119, summary: 'Marked the rounding session.' });
    store.setState({ voiceThread: live, voiceTopics: [live, old] });
    renderList({ entries: ENTRIES });

    const dividers = [...earlier().querySelectorAll('[data-voice-topic-divider]')];

    expect(dividers.every((divider) => divider.querySelector('button') === null)).toBe(true);
  });

  it('names a topic without labels by its first phrase', () => {
    const old = topicOf({ id: 't1', from: 125, to: 119, summary: '' });
    store.setState({ voiceThread: old, voiceTopics: [old] });

    renderList({ entries: ENTRIES });

    const divider = earlier().querySelector('[data-voice-topic-divider]');
    expect(divider?.textContent).toContain('mark the rounding one');
  });
});
