// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTO_LEVELS } from '@goodboy/core/auto';
import {
  AUTO_SEED_ROOT,
  AUTO_SEED_SESSION,
  seedAutoSession,
  seedAutoTree,
} from '@goodboy/db/test-helpers/auto-seeds';
import { insertSettingIfAbsent, setWorkspacePermissionDefault, upsertWorkflow } from '@goodboy/db';
import { anAgent } from '@goodboy/types/testing';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type SessionId,
  type WorkflowId,
  type WorkspaceId,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../storyHarness';
import { autoSystemPromptOf } from './autoSystemPromptOf';
import { writeRunGuidance } from '../../runGuidance/writeRunGuidance';
import { writeAutoLevel } from './writeAutoLevel';

const TARGET = { sessionId: AUTO_SEED_SESSION };
const MISSING = brandId<SessionId>({ value: 'session-notify-relay' });

let useAppStore: StoryStore;

type PromptParams = Omit<Parameters<typeof autoSystemPromptOf>[0], 'state'>;

const promptOf = (params: PromptParams) =>
  autoSystemPromptOf({ ...params, state: useAppStore.getState() });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await seedAutoSession({ db: storySqlite() });
});

describe('autoSystemPromptOf', () => {
  it('carries the weights menu of this turn, three weights and the efforts they offer', async () => {
    const prompt = await promptOf({ sessionId: AUTO_SEED_SESSION });

    expect(prompt).toContain('WEIGHTS RIGHT NOW');
    expect(prompt).toMatch(/\nheavy[ :]/);
    expect(prompt).toMatch(/\nstandard[ :]/);
    expect(prompt).toMatch(/\nlight[ :]/);
    expect(prompt).not.toMatch(/low to max/i);
  });

  it('uses level 3 for an Auto session that never picked a level', async () => {
    const prompt = await promptOf({ sessionId: AUTO_SEED_SESSION });

    expect(prompt).toContain('Initiative 3 of 5');
  });

  for (const level of AUTO_LEVELS) {
    it(`carries the saved level ${level} and no other`, async () => {
      await writeAutoLevel({ db: storySqlite(), target: TARGET, level });

      const prompt = await promptOf({ sessionId: AUTO_SEED_SESSION });

      expect(prompt).toContain(`Initiative ${level} of 5`);
      for (const other of AUTO_LEVELS.filter((candidate) => candidate !== level)) {
        expect(prompt).not.toContain(`Initiative ${other} of 5`);
      }
    });
  }

  it('follows a level changed between two turns', async () => {
    await writeAutoLevel({ db: storySqlite(), target: TARGET, level: 1 });
    const first = await promptOf({ sessionId: AUTO_SEED_SESSION });
    await writeAutoLevel({ db: storySqlite(), target: TARGET, level: 4 });
    const second = await promptOf({ sessionId: AUTO_SEED_SESSION });

    expect(first).toContain('Initiative 1 of 5');
    expect(second).toContain('Initiative 4 of 5');
  });

  it('tells the Lead that nothing can be written when new sessions are Read only', async () => {
    const free = await promptOf({ sessionId: AUTO_SEED_SESSION });
    await setWorkspacePermissionDefault({
      db: storySqlite(),
      id: brandId<WorkspaceId>({ value: 'workspace-harborline' }),
      mode: 'plan',
    });
    const held = await promptOf({ sessionId: AUTO_SEED_SESSION });

    expect(free).not.toContain('READ ONLY.');
    expect(held).toContain('READ ONLY.');
    expect(held).toContain('Initiative 1 of 5');
  });

  it('fails the prompt instead of guessing a level for a session it cannot read', async () => {
    await expect(promptOf({ sessionId: MISSING })).rejects.toThrow('The session no longer exists.');
  });
});

describe('autoSystemPromptOf with the guidance of the run', () => {
  const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
  const GUIDANCE = 'Keep every change inside ledger-core.';

  it('adds the guidance of the Auto root once', async () => {
    await writeRunGuidance({
      db: storySqlite(),
      workspaceId: WORKSPACE,
      agentId: AUTO_SEED_ROOT,
      text: GUIDANCE,
    });

    const prompt = await promptOf({
      sessionId: AUTO_SEED_SESSION,
      agentId: AUTO_SEED_ROOT,
    });

    expect(prompt).toContain(`GUIDANCE FOR THIS RUN\n`);
    expect(prompt).toContain(`\n${GUIDANCE}`);
    expect(prompt.split(GUIDANCE)).toHaveLength(2);
  });

  it('keeps the guidance on every turn because the prompt is rebuilt each time', async () => {
    await writeRunGuidance({
      db: storySqlite(),
      workspaceId: WORKSPACE,
      agentId: AUTO_SEED_ROOT,
      text: GUIDANCE,
    });
    await writeAutoLevel({ db: storySqlite(), target: TARGET, level: 1 });

    const first = await promptOf({
      sessionId: AUTO_SEED_SESSION,
      agentId: AUTO_SEED_ROOT,
    });
    const second = await promptOf({
      sessionId: AUTO_SEED_SESSION,
      agentId: AUTO_SEED_ROOT,
    });

    expect(second).toBe(first);
    expect(first).toContain(GUIDANCE);
  });

  it('is byte for byte the prompt of today when the run has no guidance', async () => {
    const without = await promptOf({ sessionId: AUTO_SEED_SESSION });
    const withRoot = await promptOf({
      sessionId: AUTO_SEED_SESSION,
      agentId: AUTO_SEED_ROOT,
    });

    expect(withRoot).toBe(without);
    expect(withRoot).not.toContain('GUIDANCE FOR THIS RUN');
  });

  it('does not hand the guidance of another agent to this one', async () => {
    await writeRunGuidance({
      db: storySqlite(),
      workspaceId: WORKSPACE,
      agentId: brandId<AgentId>({ value: 'agent-notify-relay' }),
      text: GUIDANCE,
    });

    const prompt = await promptOf({
      sessionId: AUTO_SEED_SESSION,
      agentId: AUTO_SEED_ROOT,
    });

    expect(prompt).not.toContain(GUIDANCE);
  });
});

describe('autoSystemPromptOf with a workflow', () => {
  const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
  const FIX = brandId<WorkflowId>({ value: 'wf-fix-a-flaky-test' });
  const NOW = brandId<IsoDateTime>({ value: '2026-11-25T08:00:00.000Z' });

  const seedRun = async (): Promise<void> => {
    await seedAutoTree({ db: storySqlite() });
    await upsertWorkflow(storySqlite(), {
      id: FIX,
      workspaceId: WORKSPACE,
      name: 'Fix a flaky test',
      description: 'Steps for ledger-core.',
      goal: '',
      steps: [],
      isPreset: true,
      origin: 'custom',
      entryCheck: 'Run the test ten times and confirm it fails at least once.',
      stopRule: 'It never fails, or it fails every time.',
      createdAt: NOW,
      updatedAt: NOW,
    });
    await insertSettingIfAbsent({
      db: storySqlite(),
      key: `runs.routes.${AUTO_SEED_SESSION}`,
      value: JSON.stringify({
        [AUTO_SEED_ROOT]: {
          shape: 'lead',
          row: 6,
          presetName: 'Fix a flaky test',
          workflowId: FIX,
          closeness: 'follow',
          role: null,
          choice: 'Lead plans it',
          why: 'The task names a test.',
        },
      }),
    });
  };

  it('adds the workflow section on every turn of a run that follows one', async () => {
    await seedRun();

    const first = await promptOf({
      sessionId: AUTO_SEED_SESSION,
      agentId: AUTO_SEED_ROOT,
    });
    const second = await promptOf({
      sessionId: AUTO_SEED_SESSION,
      agentId: AUTO_SEED_ROOT,
    });

    expect(first).toContain('You follow the workflow "Fix a flaky test".');
    expect(first).toContain(
      'First, check: Run the test ten times and confirm it fails at least once.',
    );
    expect(second).toBe(first);
  });

  it('keeps the rest of the prompt as it is without a workflow', async () => {
    await seedAutoTree({ db: storySqlite() });
    const prompt = await promptOf({
      sessionId: AUTO_SEED_SESSION,
      agentId: AUTO_SEED_ROOT,
    });
    const bare = await promptOf({ sessionId: AUTO_SEED_SESSION });

    expect(prompt).toBe(bare);
  });
});

describe('autoSystemPromptOf with the reply length of the Lead', () => {
  const setLength = (verbosity: 'brief' | 'normal' | 'verbose' | undefined): void => {
    useAppStore.setState({
      sessionPhaseRuns: {
        [AUTO_SEED_SESSION]: [anAgent({ id: AUTO_SEED_ROOT, verbosity })],
      },
    });
  };

  it('carries the length picked for this Lead', async () => {
    setLength('brief');

    const prompt = await promptOf({ sessionId: AUTO_SEED_SESSION, agentId: AUTO_SEED_ROOT });

    expect(prompt).toContain('Reply length is brief');
    expect(prompt).not.toContain('at most three plain sentences');
  });

  it('follows a length changed between two turns', async () => {
    setLength('brief');
    const first = await promptOf({ sessionId: AUTO_SEED_SESSION, agentId: AUTO_SEED_ROOT });
    setLength('verbose');
    const second = await promptOf({ sessionId: AUTO_SEED_SESSION, agentId: AUTO_SEED_ROOT });

    expect(first).toContain('Reply length is brief');
    expect(second).toContain('Reply length is verbose');
  });

  it('falls back to the length of the settings when the Lead picked none', async () => {
    setLength(undefined);

    const prompt = await promptOf({ sessionId: AUTO_SEED_SESSION, agentId: AUTO_SEED_ROOT });

    expect(prompt).toContain('Reply length is normal');
  });
});
