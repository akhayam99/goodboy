import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, DEFAULT_WORKFLOW_RULES, type AgentId } from '@goodboy/types';
import { aWorkspace, EMPTY_OVERRIDES } from '@goodboy/types/testing';
import {
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../storyHarness';
import { writeRunGuidance } from '../../../runtime/runGuidance/writeRunGuidance';
import { workspaceInstructionsOf } from '../../../../shared/utils/workspaceInstructionsOf';
import { saveWorkspaceInstructions } from '../../../../features/session/startRun/saveWorkspaceInstructions';
import { readRunGuidance } from '../../../runtime/runGuidance/readRunGuidance';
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
  readonly guidedAgentId?: AgentId | null;
};

const rulesOf = async ({ guidedAgentId = null }: ReadParams): Promise<string | null> => {
  const profile = await turnProfileOf({
    db: storySqlite(),
    state: useAppStore.getState(),
    workspaceId: WORKSPACE.id,
    guidedAgentId,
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

    expect(await rulesOf({})).toBe('Use pnpm.\n\nAsk first.');
  });

  it('sends nothing twice to a Lead whose run already carries the text', async () => {
    seed({ guidance: 'Use pnpm.', workingRules: 'Ask first.' });
    await guideRun('Use pnpm.\n\nAsk first.');

    expect(await rulesOf({ guidedAgentId: LEAD })).toBeNull();
  });

  it('keeps the old rules of a run that started before the two texts were one', async () => {
    seed({ guidance: 'Use pnpm.', workingRules: 'Ask first.' });
    await guideRun('Use pnpm.');

    expect(await rulesOf({ guidedAgentId: LEAD })).toBe('Ask first.');
  });

  it('adds nothing to a run that started with instructions of its own', async () => {
    seed({ guidance: 'Use pnpm.', workingRules: null });
    await guideRun('Only read.');

    expect(await rulesOf({ guidedAgentId: LEAD })).toBeNull();
  });

  it('gives the whole text to a Lead whose run holds none', async () => {
    seed({ guidance: 'Use pnpm.', workingRules: 'Ask first.' });

    expect(await rulesOf({ guidedAgentId: LEAD })).toBe('Use pnpm.\n\nAsk first.');
  });

  it('leaves a run alone when the person cleared its instructions', async () => {
    seed({ guidance: 'Use pnpm.', workingRules: 'Ask first.' });
    await guideRun('');

    expect(await rulesOf({ guidedAgentId: LEAD })).toBeNull();
  });
});

describe('the instructions after the first edit on the page', () => {
  const edit = async (text: string): Promise<void> => {
    const base = workspaceInstructionsOf({
      state: useAppStore.getState(),
      workspaceId: WORKSPACE.id,
    });
    expect(await saveWorkspaceInstructions({ workspaceId: WORKSPACE.id, text, base })).toBe(
      'saved',
    );
  };

  const rulesOfTheLead = async (): Promise<string> =>
    [
      (await readRunGuidance({
        db: storySqlite(),
        workspaceId: WORKSPACE.id,
        agentId: LEAD,
      })) ?? '',
      (await rulesOf({ guidedAgentId: LEAD })) ?? '',
    ].join('\n');

  it('keeps the old rule in a run that was already open, once', async () => {
    seed({ guidance: 'Use pnpm.', workingRules: 'Ask first.' });
    await guideRun('Use pnpm.');

    await edit('Use pnpm.\n\nAsk first.\n\nReply in English.');

    expect(await rulesOfTheLead()).toBe('Use pnpm.\n\nAsk first.\n');
  });

  it('reaches a Lead that holds no text of its own', async () => {
    seed({ guidance: 'Use pnpm.', workingRules: 'Ask first.' });

    await edit('Use pnpm.\n\nAsk first.\n\nReply in English.');

    expect(await rulesOfTheLead()).toContain('Ask first.');
    expect(await rulesOfTheLead()).toContain('Reply in English.');
  });

  it('empties nothing when the open runs cannot be reached, and Retry does it all', async () => {
    seed({ guidance: 'Use pnpm.', workingRules: 'Ask first.' });
    await guideRun('Use pnpm.');
    injectDbFault({ match: /UPDATE workspace_values/, message: 'disk unavailable' });

    await expect(edit('Use pnpm.\n\nAsk first.\n\nMore.')).rejects.toThrow();
    expect(await rulesOf({})).toBe('Use pnpm.\n\nAsk first.');

    await edit('Use pnpm.\n\nAsk first.\n\nMore.');
    expect(await rulesOf({})).toBe('Use pnpm.\n\nAsk first.\n\nMore.');
    expect(await rulesOfTheLead()).toContain('Ask first.');
  });
});
