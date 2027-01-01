import { join } from 'node:path';
import { vi } from 'vitest';
import type {
  AgentId,
  Project,
  ProjectId,
  ProviderRunId,
  SessionId,
  TurnEvent,
  WorkspaceId,
} from '@goodboy/types';
import { nextWorkspaceId, TEST_NOW } from '@goodboy/types/testing';
import { readPublishPlan } from '../../shared/lib/folderPublish/readPublishPlan';
import {
  connectedAnthropicState,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';
import { createFolderSnapshotPort } from '../../store/slices/file-versions/createFolderSnapshotPort';
import { inPlaceSnapshot } from '../../store/slices/turn/inPlaceSnapshot';
import { createInvokeRouter } from '../invokeMock';
import type { WalkDisk } from './openWalkDisk';
import { RUST_COMMANDS } from './RUST_COMMANDS';
import type { RustHalf } from './startRustHalf';

type Params = Readonly<{
  useAppStore: StoryStore;
  disk: WalkDisk;
  rust: RustHalf;
}>;

type Spawn = Readonly<{
  runId: ProviderRunId;
  sessionId: SessionId;
  agentId: AgentId;
  workingDir: string;
}>;

type Work = (spawn: Spawn) => Promise<void> | void;

type NewProjectParams = Readonly<{ name: string }>;

type StartParams = Readonly<{ workspaceId: WorkspaceId; goal: string }>;

export type WalkAgent = Readonly<{ sessionId: SessionId; agentId: AgentId }>;

type SendParams = Readonly<{ agent: WalkAgent; text: string; work: Work }>;

type ProjectParams = Readonly<{ projectId: ProjectId }>;

type PublishToParams = ProjectParams &
  Readonly<{ url: string; leaveOut?: ReadonlyArray<string>; commit?: string }>;

type JustBeforeParams = Readonly<{ command: string; act: () => void }>;

const GENTLE_WAIT = { timeout: 20_000, interval: 20 };

export const createFolderWalkKit = ({ useAppStore, disk, rust }: Params) => {
  const works = new Map<string, Work>();
  const live = new Set<string>();
  const acts = new Map<string, () => void>();
  const asking = new Set<Promise<unknown>>();

  const askRust: RustHalf['ask'] = ({ command, args }) => {
    const act = acts.get(command);
    acts.delete(command);
    act?.();
    const answer = rust.ask({ command, args });
    asking.add(answer);
    const settled = () => asking.delete(answer);
    void answer.then(settled, settled);
    return answer;
  };

  const projectOf = ({ projectId }: ProjectParams): Project => {
    const project = useAppStore.getState().projects.find(({ id }) => id === projectId);
    if (project === undefined) {
      throw new Error('the project left the store');
    }
    return project;
  };

  const reset = async (): Promise<void> => {
    works.clear();
    acts.clear();
    live.clear();
    await resetStoryStore();
    await openStorySqlite();
    inPlaceSnapshot.install({
      port: createFolderSnapshotPort({ set: useAppStore.setState, get: useAppStore.getState }),
    });
    useAppStore.setState({
      workspaces: [],
      projects: [],
      sessions: [],
      archivedSessions: {},
      ...connectedAnthropicState(),
    });
    const routing = await import('../../features/providers/routing');
    vi.mocked(routing.resolveProviderForTurn).mockResolvedValue({
      selectedProvider: 'anthropic',
      selectedModel: 'sonnet',
      reason: 'preferred',
      fallbackUsed: false,
    });
    stubStoryInvoke({
      workspaces_with_unread: [],
      workflow_list: [],
      monitor_snapshot: null,
      process_ledger_list: [],
      cleanup_scan: { offered: [], kept: [] },
      app_data_usage: {
        folder: '',
        databaseBytes: 0,
        snapshotBytes: 0,
        snapshotCount: 0,
        savedVersionsBytes: 0,
      },
      worktree_folder_facts: [],
      scratch_dir_remove: null,
      gh_run: { stdout: '', stderr: 'no git remotes found', exitCode: 1 },
    });
    const stubbed = storySpies.tauriInvoke.getMockImplementation() ?? createInvokeRouter();
    storySpies.tauriInvoke.mockImplementation(async (command?: unknown, args?: unknown) => {
      const name = String(command);
      return RUST_COMMANDS.has(name) ? askRust({ command: name, args }) : stubbed(command, args);
    });
    storySpies.cancelTurn.mockResolvedValue(undefined);
    storySpies.listLiveRunIds.mockImplementation(async () => new Set(live));
    storySpies.runTurn.mockImplementation((spawn: Spawn) =>
      (async function* stream(): AsyncIterable<TurnEvent> {
        live.add(spawn.runId);
        await works.get(spawn.agentId)?.(spawn);
        live.delete(spawn.runId);
        yield { kind: 'assistant_text', runId: spawn.runId, delta: 'Done.', at: TEST_NOW };
      })(),
    );
  };

  const settle = (): Promise<void> =>
    vi.waitFor(async () => {
      await new Promise<void>((resolve) => setTimeout(resolve, 50));
      if (asking.size > 0) {
        throw new Error('the Rust half still has a question');
      }
    }, GENTLE_WAIT);

  const newProject = async ({ name }: NewProjectParams) => {
    const workspaceId = nextWorkspaceId();
    const created = await useAppStore.getState().createWorkspaceWithFolders({
      workspaceId,
      name,
      folders: [{ kind: 'scratch', parentPath: disk.projects, name }],
      moves: [],
    });
    const [project] = created.projects;
    if (project === undefined) {
      throw new Error('the new workspace has no project');
    }
    useAppStore.setState({ currentWorkspaceId: workspaceId });
    return { workspaceId, projectId: project.id, root: join(disk.projects, name) };
  };

  const startAgent = async ({ workspaceId, goal }: StartParams): Promise<WalkAgent> => {
    const { session } = await useAppStore.getState().createSession({
      workspaceId,
      goal,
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
    }, GENTLE_WAIT);
    return { sessionId: session.id, agentId: agent.id };
  };

  const send = async ({ agent, text, work }: SendParams): Promise<void> => {
    works.set(agent.agentId, work);
    await useAppStore.getState().sendTurn({ ...agent, content: text, origin: 'operator' });
  };

  const turnsOf = async ({ sessionId }: Pick<WalkAgent, 'sessionId'>) => {
    await useAppStore.getState().loadSessionFolderTurns({ sessionId, isForced: true });
    return useAppStore.getState().sessionFolderTurns[sessionId] ?? [];
  };

  const publishTo = async ({ projectId, url, leaveOut = [], commit }: PublishToParams) =>
    useAppStore.getState().publishProject({
      projectId,
      remote: { kind: 'address', url },
      plan: await readPublishPlan({ path: projectOf({ projectId }).rootPath }),
      include: [],
      leaveOut,
      lookedAt: [],
      ...(commit !== undefined && { commit }),
    });

  const justBefore = ({ command, act }: JustBeforeParams): void => {
    acts.set(command, act);
  };

  return {
    reset,
    settle,
    newProject,
    startAgent,
    send,
    turnsOf,
    publishTo,
    justBefore,
    projectOf,
    live,
  };
};
