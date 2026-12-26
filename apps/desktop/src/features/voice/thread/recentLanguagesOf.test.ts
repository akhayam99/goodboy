vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { aSession } from '@goodboy/types/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import { turnEntryOf } from '../turnEntryOf';
import { recentLanguagesOf } from './recentLanguagesOf';

type TurnParams = {
  readonly id: string;
  readonly workspaceId: string | null;
  readonly language: string;
  readonly said?: string;
};

const turnOf = ({ id, workspaceId, language, said = 'ledger-core' }: TurnParams) =>
  turnEntryOf({
    id,
    said,
    source: 'voice',
    languages: [language],
    outcome: 'Answered',
    status: 'done',
    steps: [],
    items: [],
    workspaceId,
    createdAt: '2026-12-18T10:00:00.000Z',
  });

const here = aSession({ goal: 'Refund the duplicate payout' });

const turns = [
  turnOf({ id: 'now', workspaceId: here.workspaceId, language: 'en' }),
  turnOf({ id: 'elsewhere', workspaceId: 'northwind', language: 'it' }),
  turnOf({ id: 'before', workspaceId: here.workspaceId, language: 'es' }),
];

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    sessions: [here],
    currentSessionId: here.id,
    currentWorkspaceId: here.workspaceId,
    voiceTurnIds: turns.map((turn) => turn.id),
    voiceTurns: Object.fromEntries(turns.map((turn) => [turn.id, turn])),
  });
});

describe('recentLanguagesOf', () => {
  it('reads the languages of the workspace of the phrase only', () => {
    const state = store.getState();
    expect(recentLanguagesOf({ state, turnId: 'now' })).toEqual(['es']);
    expect(recentLanguagesOf({ state, turnId: 'elsewhere' })).toEqual([]);
    expect(recentLanguagesOf({ state, turnId: null })).toEqual(['en', 'es']);
  });

  it('trusts the words of an old phrase over the language it was marked with', () => {
    const marked = turnOf({
      id: 'marked',
      workspaceId: here.workspaceId,
      language: 'en',
      said: 'cosa devo fare adesso',
    });
    store.setState({ voiceTurns: { marked }, voiceTurnIds: ['marked'] });

    expect(recentLanguagesOf({ state: store.getState(), turnId: null })).toEqual(['it']);
  });
});
