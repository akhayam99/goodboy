import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, DEFAULT_WORKFLOW_RULES, type AgentId } from '@goodboy/types';
import { aWorkspace, EMPTY_OVERRIDES } from '@goodboy/types/testing';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../storyHarness';
import { writeRunGuidance } from '../../../runtime/runGuidance/writeRunGuidance';
import { turnProfileOf } from './turnProfileOf';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).sqliteDbLibModuleMock(),
);

let useAppStore: StoryStore;

const WORKSPACE = aWorkspace({ name: 'Harborline' });
const LEAD = brandId<AgentId>({ value: 'agent-lead' });

type SeedParams = {
  readonly guidance: string;
  readonly workingRules: string | null;
};

const seed = ({ guidance, workingRules }: SeedParams): void =>
  useAppStore.setState({
    workspaces: [
      {
        ...WORKSPACE,
        profile: { roles: ['Tech Lead'], aboutWork: null, workingRules, explainMore: [] },
      },
    ],
    workspaceOverrides: {
      [WORKSPACE.id]: {
        ...EMPTY_OVERRIDES,
        workflowRules: { ...DEFAULT_WORKFLOW_RULES, standingGuidance: guidance },
      },
    },
  });

type ReadParams = {
  readonly isInRun: boolean;
  readonly guidedAgentId?: AgentId | null;
};

const rulesOf = async ({ isInRun, guidedAgentId = null }: ReadParams): Promise<string | null> => {
  const profile = await turnProfileOf({
    db: storySqlite(),
    state: useAppStore.getState(),
    workspaceId: WORKSPACE.id,
    guidedAgentId,
    isInRun,
  });
  return profile.workingRules;
};

const guideRun = (text: string): Promise<void> =>
  writeRunGuidance({ db: storySqlite(), workspaceId: WORKSPACE.id, agentId: LEAD, text });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await storySqlite().execute(
    'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [WORKSPACE.id, 'Harborline', 'harborline', 1, 1],
  );
});

describe('the instructions an agent gets with its turn', () => {
  it('gives an agent outside a run the whole text', async () => {
    seed({ guidance: 'Use pnpm.', workingRules: 'Ask first.' });

    expect(await rulesOf({ isInRun: false })).toBe('Use pnpm.\n\nAsk first.');
  });

  it('sends nothing twice to a Lead whose run already carries the text', async () => {
    seed({ guidance: 'Use pnpm.', workingRules: 'Ask first.' });
    await guideRun('Use pnpm.\n\nAsk first.');

    expect(await rulesOf({ isInRun: true, guidedAgentId: LEAD })).toBeNull();
  });

  it('keeps the old rules of a run that started before the two texts were one', async () => {
    seed({ guidance: 'Use pnpm.', workingRules: 'Ask first.' });
    await guideRun('Use pnpm.');

    expect(await rulesOf({ isInRun: true, guidedAgentId: LEAD })).toBe('Ask first.');
  });

  it('adds nothing to a run that started with instructions of its own', async () => {
    seed({ guidance: 'Use pnpm.', workingRules: null });
    await guideRun('Only read.');

    expect(await rulesOf({ isInRun: true, guidedAgentId: LEAD })).toBeNull();
  });
});
