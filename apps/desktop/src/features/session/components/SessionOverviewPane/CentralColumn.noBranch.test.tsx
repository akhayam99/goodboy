// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { brandId, type Agent, type AgentId, type Project, type StepId } from '@goodboy/types';
import type { RunState } from '@goodboy/core/run-state';
import { anAgent, aProject } from '@goodboy/types/testing';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { aDelegation, aPlanRow, aView, FIXTURE_ROOT } from '../../../auto/testing/autoViewFixtures';
import { NOW_SESSION, NOW_STARTED_AT, aNowAgent } from '../../central/now/testing/nowModelOf';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  importStore,
  resetStoryStore,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
} from '../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { sceneInvoke, clearSceneInvoke } from '../../../../test/sceneInvoke';
import { resetWorktreeStatusCache } from '../../../../store/runtime/worktreeStatuses/cache';
import {
  COLUMN_SESSION_ID,
  seedCentralColumn,
} from '../../../../app/components/MockScene/scenes/u26/centralColumnSeed';

let useAppStore: Awaited<ReturnType<typeof importStore>>;
let CentralColumn: typeof import('./CentralColumn').CentralColumn;

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  useAppStore = await importStore();
  ({ CentralColumn } = await import('./CentralColumn'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  resetWorktreeStatusCache();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(cleanup);

type Scene = Readonly<{
  name: string;
  run: RunState;
  agent: Agent;
  replacement: Agent | null;
  view: AutoTreeView | null;
  isEnded: boolean;
}>;

const SLOT = brandId<StepId>({ value: 'step-slot' });

type ReplacementParams = {
  readonly agent: Agent;
};

const replacementOf = ({ agent }: ReplacementParams): Agent =>
  anAgent({
    id: brandId<AgentId>({ value: `${agent.id}-again` }),
    sessionId: agent.sessionId,
    kind: agent.kind,
    name: agent.name,
    status: 'completed',
    stepId: SLOT,
    ordinal: 2,
    startedAt: NOW_STARTED_AT,
  });

type LeadParams = {
  readonly name: string;
  readonly run: RunState;
  readonly view: AutoTreeView;
  readonly status?: Agent['status'];
  readonly isEnded?: boolean;
};

const leadScene = ({ name, run, view, status = 'running', isEnded = false }: LeadParams): Scene => {
  const agent = anAgent({
    id: FIXTURE_ROOT,
    sessionId: NOW_SESSION,
    kind: 'auto',
    name: 'Fix the team page header on mobile',
    status,
    stoppedBy: status === 'stopped' ? 'app' : undefined,
    stepId: isEnded ? SLOT : undefined,
    ordinal: 1,
    startedAt: NOW_STARTED_AT,
  });
  return {
    name,
    run,
    view,
    isEnded,
    agent,
    replacement: isEnded ? replacementOf({ agent }) : null,
  };
};

type AgentParams = {
  readonly name: string;
  readonly run: RunState;
  readonly status: Agent['status'];
  readonly isEnded?: boolean;
};

const agentScene = ({ name, run, status, isEnded = false }: AgentParams): Scene => {
  const base = aNowAgent({
    key: 'scout',
    name: 'Which pages use the old wrapper?',
    status,
    kind: 'scout',
    stoppedBy: status === 'stopped' ? 'app' : undefined,
  });
  const agent = isEnded ? { ...base, stepId: SLOT, ordinal: 1 } : base;
  return {
    name,
    run,
    view: null,
    isEnded,
    agent,
    replacement: isEnded ? replacementOf({ agent }) : null,
  };
};

const OPEN_ASK = aDelegation({ key: 'scout', role: 'scout', state: 'awaiting_confirm' });

const SCENES: ReadonlyArray<Scene> = [
  leadScene({ name: 'a Lead deciding', run: 'running', view: aView({ phase: 'deciding' }) }),
  leadScene({
    name: 'a Lead with a plan waiting',
    run: 'needsYou',
    view: aView({ phase: 'waiting', artifacts: [aPlanRow()] }),
  }),
  leadScene({ name: 'a Lead at rest', run: 'over', view: aView({ phase: 'done' }) }),
  leadScene({
    name: 'a Lead at rest with an open ask',
    run: 'needsYou',
    view: aView({ phase: 'done', delegations: [OPEN_ASK] }),
  }),
  leadScene({ name: 'a Lead finished', run: 'over', view: aView({ phase: 'finished' }) }),
  leadScene({
    name: 'a Lead stopped',
    run: 'stopped',
    view: aView({ phase: 'stopped' }),
    status: 'stopped',
  }),
  leadScene({
    name: 'a Lead stopped and replaced',
    run: 'over',
    view: aView({ phase: 'stopped' }),
    status: 'stopped',
    isEnded: true,
  }),
  leadScene({
    name: 'a Lead that failed',
    run: 'needsYou',
    view: aView({ phase: 'blocked' }),
    status: 'failed',
  }),
  leadScene({
    name: 'a Lead that failed and was replaced',
    run: 'over',
    view: aView({ phase: 'blocked' }),
    status: 'failed',
    isEnded: true,
  }),
  agentScene({ name: 'an agent not started', run: 'queued', status: 'pending' }),
  agentScene({ name: 'an agent running', run: 'running', status: 'running' }),
  agentScene({ name: 'an agent that failed', run: 'needsYou', status: 'failed' }),
  agentScene({
    name: 'an agent that failed and was ended',
    run: 'over',
    status: 'failed',
    isEnded: true,
  }),
  agentScene({ name: 'an agent stopped', run: 'stopped', status: 'stopped' }),
  agentScene({ name: 'an agent stopped and ended', run: 'over', status: 'stopped', isEnded: true }),
  agentScene({ name: 'an agent completed', run: 'over', status: 'completed' }),
];

type HomeParams = {
  readonly scene: Scene;
};

const homeOf = ({ scene }: HomeParams): ReadonlyArray<string> => {
  switch (scene.run) {
    case 'running':
      return ['now'];
    case 'needsYou':
      return ['needs-you', 'next'];
    case 'queued':
    case 'stopped':
    case 'over':
      return ['activity'];
    default: {
      const exhaustive: never = scene.run;
      return exhaustive;
    }
  }
};

const ROW =
  '[data-testid^="now-row-"], [data-move], [data-needs-you-question], [data-overview-recent] > *';

type ShowParams = HomeParams & {
  readonly projects?: ReadonlyArray<Project>;
};

const show = async ({ scene, projects }: ShowParams) => {
  seedCentralColumn({ kind: 'mid' });
  const agents = [scene.agent, ...(scene.replacement === null ? [] : [scene.replacement])].map(
    (agent) => ({ ...agent, sessionId: COLUMN_SESSION_ID }),
  );
  useAppStore.setState({
    sessionOpenQuestions: { [COLUMN_SESSION_ID]: [] },
    sessionPhaseRuns: { [COLUMN_SESSION_ID]: agents },
    agentTurnState: {},
    autoTreeViews: { [COLUMN_SESSION_ID]: scene.view === null ? [] : [scene.view] },
    sessionProjectMounts: { [COLUMN_SESSION_ID]: [] },
    sessionMounts: { [COLUMN_SESSION_ID]: [] },
    sessionEvents: { [COLUMN_SESSION_ID]: [] },
    sessionPlans: { [COLUMN_SESSION_ID]: [] },
    sessionFolderTurns: { [COLUMN_SESSION_ID]: [] },
    ...(projects !== undefined && { projects }),
  });
  const session = useAppStore
    .getState()
    .sessions.find((candidate) => candidate.id === COLUMN_SESSION_ID);
  if (session === undefined) {
    throw new Error('The seed must hold the session');
  }
  render(
    <ToastProvider>
      <CentralColumn session={session} />
    </ToastProvider>,
  );
};

describe('work with no branch', () => {
  it.each(SCENES)('$name has a row on the page', async (scene) => {
    await show({ scene });

    await waitFor(() => {
      const homes = [...document.querySelectorAll(ROW)].map((row) =>
        row.closest('[data-overview-section]')?.getAttribute('data-overview-section'),
      );
      expect(homes.some((home) => home != null && homeOf({ scene }).includes(home))).toBe(true);
    });
  });
});

type KindsParams = {
  readonly kinds: ReadonlyArray<Project['kind']>;
};

const AT_REST = agentScene({ name: 'an agent completed', run: 'over', status: 'completed' });

const projectsOf = ({ kinds }: KindsParams): ReadonlyArray<Project> => {
  seedCentralColumn({ kind: 'mid' });
  const session = useAppStore
    .getState()
    .sessions.find((candidate) => candidate.id === COLUMN_SESSION_ID);
  if (session === undefined) {
    throw new Error('The seed must hold the session');
  }
  return kinds.map((kind, index) =>
    aProject({
      workspaceId: session.workspaceId,
      name: index === 0 ? 'acme-notes' : 'ledger-core',
      rootPath: `/mock/Code/${index === 0 ? 'acme-notes' : 'ledger-core'}`,
      kind,
    }),
  );
};

describe('a workspace that works in its folder', () => {
  it('has no Branches and one Add project, in Folder', async () => {
    await show({ scene: AT_REST, projects: projectsOf({ kinds: ['folder'] }) });

    const folder = within(await screen.findByRole('region', { name: 'Folder' }));
    folder.getByRole('button', { name: 'Add project' });
    expect(screen.queryAllByRole('region', { name: /^Branches/ })).toHaveLength(0);
    expect(screen.getAllByRole('button', { name: 'Add project' })).toHaveLength(1);
  });

  it('keeps Branches and its one Mount a project when a repository is there too', async () => {
    await show({ scene: AT_REST, projects: projectsOf({ kinds: ['folder', 'repo'] }) });

    await screen.findByRole('region', { name: 'Folder' });
    const branches = within(screen.getByRole('region', { name: /^Branches/ }));
    branches.getByRole('button', { name: 'Mount a project' });
    expect(screen.getAllByRole('button', { name: 'Mount a project' })).toHaveLength(1);
  });
});
