import { vi } from 'vitest';
import { getDefaultTurnModel } from '@goodboy/core/providers';
import { insertProject, insertSessionMount } from '@goodboy/db';
import { TEST_NOW } from '@goodboy/types/testing';
import {
  brandId,
  type MountId,
  type Project,
  type ProjectId,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
  type WorkspaceId,
} from '@goodboy/types';

type StoryHarness = typeof import('../store/storyHarness');

type Spawn = {
  readonly runId: ProviderRunId;
  readonly deliveryId?: string;
  readonly confinedRole?: string;
  readonly prompt?: string;
};

type Started = Readonly<{ runId: string; role: string; prompt: string }>;

type EndParams = {
  readonly runId: string;
  readonly text: string;
};

export type WindowModules = Readonly<{
  harness: StoryHarness;
  turn: typeof import('../features/chat/turn');
  routing: typeof import('../features/providers/routing');
}>;

type InstallParams = {
  readonly modules: WindowModules;
};

export const DELEGATE_TO_TWO = `Two agents will look.\n<<auto>>${JSON.stringify({
  action: 'delegate',
  requestId: 'r1',
  children: [
    { role: 'scout', task: 'map the ledger export', reason: 'orientation' },
    { role: 'investigator', task: 'find why the export drifts', reason: 'cause' },
  ],
})}<</auto>>`;

export const importWindowModules = async (): Promise<WindowModules> => ({
  harness: await import('../store/storyHarness'),
  turn: await import('../features/chat/turn'),
  routing: await import('../features/providers/routing'),
});

export const createLeadRuns = () => {
  const deliveries = new Map<string, string>();
  const live = new Set<string>();
  const ends = new Map<string, () => void>();
  const texts = new Map<string, string>();
  const started: Started[] = [];

  const endRun = ({ runId, text }: EndParams): void => {
    texts.set(runId, text);
    live.delete(runId);
    ends.get(runId)?.();
  };

  const install = ({ modules }: InstallParams): void => {
    const { harness, turn, routing } = modules;
    const { storySpies } = harness;
    storySpies.cancelTurn.mockImplementation(async (runId: unknown) => {
      endRun({ runId: String(runId), text: '' });
    });
    storySpies.listLiveRunIds.mockImplementation(async () => new Set(live));
    storySpies.runTurn.mockImplementation((spawn: Spawn) => {
      const { runId } = spawn;
      deliveries.set(spawn.deliveryId ?? runId, runId);
      live.add(runId);
      started.push({
        runId,
        role: spawn.confinedRole ?? '',
        prompt: spawn.prompt ?? '',
      });
      const ended = new Promise<void>((resolve) => {
        ends.set(runId, resolve);
      });
      return (async function* stream(): AsyncIterable<TurnEvent> {
        await ended;
        const delta = texts.get(runId) ?? '';
        if (delta !== '') {
          yield { kind: 'assistant_text', runId, delta, at: TEST_NOW };
        }
      })();
    });
    storySpies.scratchDirPrepare.mockResolvedValue('/tmp/goodboy-root/scratch/harborline');
    harness.stubStoryInvoke({ workspaces_with_unread: [], workflow_list: [], step_def_list: [] });
    vi.mocked(turn.lookupDeliveryRun).mockImplementation(async ({ deliveryId }) => {
      const runId = deliveries.get(deliveryId);
      return runId === undefined ? null : { runId, isLive: live.has(runId) };
    });
    vi.mocked(routing.resolveProviderForTurn).mockResolvedValue({
      selectedProvider: 'anthropic',
      selectedModel: getDefaultTurnModel({ id: 'anthropic' }),
      reason: 'preferred',
      fallbackUsed: false,
    });
  };

  const endAll = (): void => {
    for (const runId of [...ends.keys()]) {
      endRun({ runId, text: '' });
    }
  };

  return {
    started,
    live,
    endRun,
    endAll,
    install,
    leadTurns: (): ReadonlyArray<Started> => started.filter(({ role }) => role === 'auto'),
  };
};

type AttachParams = {
  readonly harness: Pick<StoryHarness, 'storySqlite' | 'buildStoryProject'>;
  readonly workspaceId: WorkspaceId;
  readonly sessionId: SessionId;
};

export const attachLedgerCore = async ({
  harness,
  workspaceId,
  sessionId,
}: AttachParams): Promise<Project> => {
  const db = harness.storySqlite();
  const project = harness.buildStoryProject({
    id: brandId<ProjectId>({ value: 'project-ledger-core' }),
    workspaceId,
    name: 'ledger-core',
    kind: 'repo',
    rootPath: '/work/harborline/ledger-core',
  });
  await insertProject({ db, project });
  await insertSessionMount({
    db,
    mount: {
      id: brandId<MountId>({ value: 'mount-ledger-core' }),
      sessionId,
      projectId: project.id,
      worktreePath: '/work/harborline/ledger-core/.goodboy/worktrees/export',
      lastWorktreePath: null,
      branch: 'ak/ledger-export',
      baseBranch: 'main',
      parallelIndex: 0,
      mountName: 'ledger-core',
      repoSlug: null,
      isAttached: true,
      diskState: 'present',
      revision: 0,
      branchOrigin: 'created',
      createdAt: TEST_NOW,
      updatedAt: TEST_NOW,
    },
  });
  return project;
};
