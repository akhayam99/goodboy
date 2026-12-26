// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Agent } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { bindTarget } from '../../features/actions/registry';
import { SESSION, agentFixture, sessionFixture } from '../helpers/actionFixtures';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(resetStoryStore);

type Params = {
  readonly agents: ReadonlyArray<Agent>;
};

const descriptionWith = ({ agents }: Params): string | undefined => {
  useAppStore.setState({
    sessions: [sessionFixture()],
    sessionBranches: { [SESSION]: '' },
    sessionPhaseRuns: { [SESSION]: agents },
  });
  return bindTarget({
    state: useAppStore.getState(),
    target: { kind: 'session', sessionId: SESSION },
  })
    ?.resolve()
    .find((candidate) => candidate.id === 'session.delete')?.confirm?.description;
};

describe('the delete confirm of a session', () => {
  it('says that the agents at work are stopped first', () => {
    expect(descriptionWith({ agents: [agentFixture({ status: 'running' })] })).toBe(
      "Stops 1 agent first. Removed: transcript, file versions, images. Kept: cost. This can't be undone.",
    );
  });

  it('says nothing about agents when none is at work', () => {
    expect(descriptionWith({ agents: [agentFixture({ status: 'completed' })] })).toBe(
      "Removed: transcript, file versions, images. Kept: cost. This can't be undone.",
    );
  });
});
