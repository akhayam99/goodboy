vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);
vi.mock('../../../features/permissions/permissions', async () =>
  (await import('../../storyHarness')).permissionsModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TURN_EVENT_CUT_MARK,
  brandId,
  type AgentId,
  type ProviderRunId,
  type SessionId,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  STORY_NOW,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../storyHarness';

const AGENT_ID = brandId<AgentId>({ value: 'agent-1' });
const RUN_ID = brandId<ProviderRunId>({ value: 'run-1' });
const session = aSession({ goal: 'Refund the duplicate payout' });
const SESSION_ID: SessionId = session.id;

type FollowUp = { readonly agentId?: AgentId; readonly content: string };

let useAppStore: StoryStore;
let followUps: FollowUp[];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  followUps = [];
  useAppStore.setState({
    sessions: [session],
    sendTurn: async (input) => {
      followUps.push({ agentId: input.agentId, content: input.content });
      return { blockedOverBudget: false };
    },
  });
});

describe('a rule that would allow any command', () => {
  it('is never saved, and the ask stays open', async () => {
    await expect(
      useAppStore.getState().allowWithRule({
        sessionId: SESSION_ID,
        agentId: AGENT_ID,
        toolUseId: 'tu-1',
        toolName: 'Bash',
        runId: RUN_ID,
        scope: 'workspace',
        pattern: { tool: 'Bash', argsMatcher: 'bash *' },
      }),
    ).rejects.toThrow('"bash" can run any command');
    expect(storySpies.invokePermissionRuleUpsert).not.toHaveBeenCalled();
    expect(useAppStore.getState().transcripts[AGENT_ID] ?? []).toEqual([]);
    expect(followUps).toEqual([]);
  });
});

const allow = () =>
  useAppStore.getState().allowWithRule({
    sessionId: SESSION_ID,
    agentId: AGENT_ID,
    toolUseId: 'tu-1',
    toolName: 'Bash',
    runId: RUN_ID,
    scope: 'workspace',
    pattern: { tool: 'Bash', argsMatcher: 'pnpm test *' },
  });

describe('allowWithRule', () => {
  it('writes the rule first, then resumes the blocked call without a Retry click', async () => {
    await allow();

    expect(storySpies.invokePermissionRuleUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: 'workspace',
        patternTool: 'Bash',
        patternArgsMatcher: 'pnpm test *',
        decision: 'allow',
      }),
    );
    expect(followUps).toEqual([
      {
        agentId: AGENT_ID,
        content:
          'Permission for Bash is now granted.\nRetry the tool call that was blocked, then continue where you stopped.',
      },
    ]);
  });

  it('records the decision in the transcript before it resumes', async () => {
    await allow();

    const decisions = (useAppStore.getState().transcripts[AGENT_ID] ?? []).filter(
      (event) => event.kind === 'permission_decision',
    );
    expect(decisions).toHaveLength(1);
  });

  it('does not resume, and says so by rejecting, when the rule cannot be written', async () => {
    storySpies.invokePermissionRuleUpsert.mockRejectedValueOnce(new Error('database is locked'));

    await expect(allow()).rejects.toThrow('database is locked');

    expect(followUps).toEqual([]);
    expect(useAppStore.getState().transcripts[AGENT_ID] ?? []).toEqual([]);
  });

  it('keeps the rule and starts no second turn when the agent already runs', async () => {
    useAppStore.setState({
      agentTurnState: { [AGENT_ID]: { kind: 'running', runId: RUN_ID, startedAt: STORY_NOW } },
    });

    await allow();

    expect(storySpies.invokePermissionRuleUpsert).toHaveBeenCalledTimes(1);
    expect(followUps).toEqual([]);
  });

  it('saves no rule from a request that was kept only in part', async () => {
    useAppStore.setState({
      transcripts: {
        [AGENT_ID]: [
          {
            kind: 'permission_request',
            runId: RUN_ID,
            toolUseId: 'tu-1',
            toolName: 'Bash',
            input: TURN_EVENT_CUT_MARK,
            at: STORY_NOW,
          },
        ],
      },
    });

    await expect(allow()).rejects.toThrow('only a part of this request');

    expect(storySpies.invokePermissionRuleUpsert).not.toHaveBeenCalled();
    expect(followUps).toEqual([]);
  });
});

type AskParams = {
  readonly toolUseId: string;
  readonly toolName: string;
  readonly input: unknown;
};

const asked = ({ toolUseId, toolName, input }: AskParams) => ({
  kind: 'permission_request' as const,
  runId: RUN_ID,
  toolUseId,
  toolName,
  input,
  at: STORY_NOW,
});

const pictures = Array.from({ length: 8 }, (_, index) =>
  asked({
    toolUseId: `tu-${index + 1}`,
    toolName: 'Read',
    input: { file_path: `/work/pictures/step-${index + 1}.png` },
  }),
);

const decidedIds = (): ReadonlyArray<string> =>
  (useAppStore.getState().transcripts[AGENT_ID] ?? []).flatMap((event) =>
    event.kind === 'permission_decision' && event.decision === 'allow' ? [event.toolUseId] : [],
  );

describe('a rule answers what else it covers', () => {
  it('closes the seven other reads of one folder and continues the agent once', async () => {
    useAppStore.setState({ transcripts: { [AGENT_ID]: pictures } });

    await useAppStore.getState().allowWithRule({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      toolUseId: 'tu-2',
      toolName: 'Read',
      runId: RUN_ID,
      scope: 'workspace',
      pattern: { tool: 'Read', argsMatcher: '//work/pictures/**' },
    });

    expect(new Set(decidedIds())).toEqual(new Set(pictures.map((ask) => ask.toolUseId)));
    expect(followUps).toHaveLength(1);
  });

  it('leaves a key and a secret file of the same folder to the person', async () => {
    const paths = ['a.ts', 'b.ts', '.env', '.env.local', 'server.pem', 'id_ed25519'];
    const reads = paths.map((name) =>
      asked({
        toolUseId: name,
        toolName: 'Read',
        input: { file_path: `/work/payments-api/${name}` },
      }),
    );
    useAppStore.setState({ transcripts: { [AGENT_ID]: reads } });

    await useAppStore.getState().allowWithRule({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      toolUseId: 'a.ts',
      toolName: 'Read',
      runId: RUN_ID,
      scope: 'session',
      pattern: { tool: 'Read', argsMatcher: '//work/payments-api/**' },
    });

    expect(new Set(decidedIds())).toEqual(new Set(['a.ts', 'b.ts']));
    expect(followUps).toEqual([]);
  });

  it('leaves another folder, another command and a chained command to the person', async () => {
    useAppStore.setState({
      transcripts: {
        [AGENT_ID]: [
          asked({ toolUseId: 'tu-1', toolName: 'Bash', input: { command: 'pnpm test a' } }),
          asked({ toolUseId: 'tu-2', toolName: 'Bash', input: { command: 'pnpm test b' } }),
          asked({ toolUseId: 'tu-3', toolName: 'Bash', input: { command: 'pnpm publish' } }),
          asked({
            toolUseId: 'tu-4',
            toolName: 'Bash',
            input: { command: 'pnpm test c\ngit push origin ak/retry' },
          }),
          asked({ toolUseId: 'tu-5', toolName: 'Bash', input: TURN_EVENT_CUT_MARK }),
        ],
      },
    });

    await allow();

    expect(new Set(decidedIds())).toEqual(new Set(['tu-1', 'tu-2']));
    expect(followUps).toEqual([]);
  });
});
