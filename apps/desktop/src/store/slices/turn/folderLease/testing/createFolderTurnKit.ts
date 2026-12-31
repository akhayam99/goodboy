import { vi } from 'vitest';
import { insertProject, insertWorkspace } from '@goodboy/db';
import { aProject, nextWorkspaceId } from '@goodboy/types/testing';
import type { AgentId, SessionId } from '@goodboy/types';
import {
  buildStoryWorkspace,
  connectedAnthropicState,
  emptyTurnStream,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../storyHarness';
import type { SendTurnInput } from '../../types';
import { inPlaceSnapshot } from '../../inPlaceSnapshot';
import { writerWaiters } from '../../writerWaiters';

type Params = Readonly<{
  useAppStore: StoryStore;
}>;

type AgentParams = Readonly<{
  sessionId: SessionId;
  agentId: AgentId;
}>;

type SendParams = AgentParams & Readonly<{ extra?: Partial<SendTurnInput> }>;

type CommandArgs = Readonly<{ paths: ReadonlyArray<string>; holder: string }>;

type InvokeParams = Readonly<{ overrides?: Record<string, unknown> }>;

export const createFolderTurnKit = ({ useAppStore }: Params) => {
  const workspace = buildStoryWorkspace({
    id: nextWorkspaceId(),
    name: 'Harborline',
    slug: 'harborline',
  });
  const root = '/tmp/Projects/harborline';
  const project = aProject({
    workspaceId: workspace.id,
    name: 'harborline',
    rootPath: root,
    kind: 'folder',
  });
  const holders = new Map<string, string>();
  const cancelled: Array<CommandArgs> = [];

  const stubInvoke = ({ overrides = {} }: InvokeParams = {}): void =>
    stubStoryInvoke({
      workspaces_with_unread: [],
      worktree_write_set_cancel: (args: CommandArgs) => {
        cancelled.push({ paths: args.paths, holder: args.holder });
        return null;
      },
      ...overrides,
    });

  const reset = async (): Promise<void> => {
    await resetStoryStore();
    inPlaceSnapshot.reset();
    holders.clear();
    cancelled.length = 0;
    const db = await openStorySqlite();
    await insertWorkspace({ db, workspace });
    await insertProject({ db, project });
    useAppStore.setState({
      workspaces: [workspace],
      currentWorkspaceId: workspace.id,
      projects: [project],
      sessions: [],
      archivedSessions: {},
      ...connectedAnthropicState(),
    });
    const routing = await import('../../../../../features/providers/routing');
    vi.mocked(routing.resolveProviderForTurn).mockResolvedValue({
      selectedProvider: 'anthropic',
      selectedModel: 'sonnet',
      reason: 'preferred',
      fallbackUsed: false,
    });
    stubInvoke();
    storySpies.scratchDirPrepare.mockResolvedValue('/tmp/goodboy-root/scratch/harborline');
    storySpies.cancelTurn.mockResolvedValue(undefined);
    storySpies.listLiveRunIds.mockResolvedValue(new Set<string>());
    storySpies.runTurn.mockImplementation(() => emptyTurnStream());
    storySpies.acquireWriteSet.mockImplementation(async ({ paths, holder }) => {
      const blockedPath = paths.find((path) => (holders.get(path) ?? holder) !== holder);
      if (blockedPath !== undefined) {
        const blockedBy = holders.get(blockedPath) ?? null;
        return { isGranted: false, entries: [], blockedPath, blockedBy };
      }
      for (const path of paths) {
        holders.set(path, holder);
      }
      return {
        isGranted: true,
        entries: paths.map((path) => ({ path, token: `token:${holder}` })),
        blockedPath: null,
        blockedBy: null,
      };
    });
    storySpies.releaseWriteSet.mockImplementation(async ({ entries, holder }) => {
      const released = entries
        .map(({ path }) => path)
        .filter((path) => holders.get(path) === holder);
      for (const path of released) {
        holders.delete(path);
      }
      return released;
    });
  };

  const startAgent = async (): Promise<AgentParams> => {
    const { session } = await useAppStore.getState().createSession({
      workspaceId: workspace.id,
      goal: 'Build a page that lists our boats',
      firstAgentKind: 'generic',
    });
    const [agent] = useAppStore.getState().sessionPhaseRuns[session.id] ?? [];
    if (agent === undefined) {
      throw new Error('createSession left no agent');
    }
    await vi.waitFor(() => {
      const kind = useAppStore.getState().agentTurnState[agent.id]?.kind;
      if (kind === 'running' || kind === 'starting') {
        throw new Error('the first agent is still busy');
      }
    });
    storySpies.runTurn.mockClear();
    storySpies.acquireWriteSet.mockClear();
    return { sessionId: session.id, agentId: agent.id };
  };

  const send = ({ sessionId, agentId, extra = {} }: SendParams) =>
    useAppStore.getState().sendTurn({
      sessionId,
      agentId,
      content: 'Add the price of each boat',
      origin: 'operator',
      ...extra,
    });

  const untilWaiting = ({ agentId }: Pick<AgentParams, 'agentId'>) =>
    vi.waitFor(() => {
      const wait = useAppStore.getState().agentWriterWait[agentId];
      if (wait === undefined) {
        throw new Error('the agent does not wait');
      }
      return wait;
    });

  const freeFolder = (): void => {
    holders.clear();
    writerWaiters.wake();
  };

  return {
    workspace,
    project,
    root,
    holders,
    cancelled,
    stubInvoke,
    reset,
    startAgent,
    send,
    untilWaiting,
    freeFolder,
  };
};
