vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { aSession } from '@goodboy/types/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../store/storyHarness';
import { languageHintsOf } from './languageHintsOf';
import { turnEntryOf } from './turnEntryOf';

type TurnsParams = {
  readonly languages: ReadonlyArray<string>;
  readonly workspaceId: string;
};

const here = aSession({ goal: 'Refund the duplicate payout' });

let store: StoryStore;

const seedTurns = ({ languages, workspaceId }: TurnsParams): void => {
  const turns = languages.map((language, index) =>
    turnEntryOf({
      id: `${workspaceId}-${index}`,
      said: 'mostrami la board',
      source: 'voice',
      languages: [language],
      outcome: 'Answered',
      status: 'done',
      steps: [],
      items: [],
      workspaceId,
      createdAt: '2026-12-18T10:00:00.000Z',
    }),
  );
  store.setState({
    voiceTurns: Object.fromEntries(turns.map((turn) => [turn.id, turn])),
    voiceTurnIds: turns.map((turn) => turn.id),
  });
};

const settledOf = () => languageHintsOf({ state: store.getState() }).settled;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    sessions: [here],
    currentSessionId: here.id,
    voiceLanguage: { choice: 'auto', detected: null, settled: 'en', spoken: [] },
  });
});

describe('the language the engine leans to', () => {
  it('is the one of most of the last phrases of this workspace', () => {
    seedTurns({ languages: ['en', 'it', 'it', 'it'], workspaceId: here.workspaceId });

    expect(settledOf()).toBe('it');
  });

  it('is the saved one when this workspace has no phrase yet', () => {
    seedTurns({ languages: ['it', 'it'], workspaceId: 'northwind' });

    expect(settledOf()).toBe('en');
  });
});
