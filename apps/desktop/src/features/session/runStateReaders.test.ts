// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { RunState } from '@goodboy/core/run-state';
import { brandId, type Agent, type AgentId, type StepId } from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import type { AutoTreeView } from '../../store/slices/auto-view/state';
import { sessionRunStatesOf } from '../../store/runtime/live-work/sessionRunStatesOf';
import { autoTreeStatesOf } from '../../store/slices/session-view/autoRoots/autoTreeStatesOf';
import { endedRunIdsOf } from '../../store/slices/session-view/settle/endedRunIdsOf';
import { autoGlanceOf } from '../auto/glance/autoGlanceOf';
import { autoTreeWordOf } from '../auto/autoTreeWordOf';
import { aDelegation, aPlanRow, aView, FIXTURE_ROOT } from '../auto/testing/autoViewFixtures';
import { agentStateFrom } from '../companion/actions/targets';
import { agentStateOf } from '../workTreeModel/agentStateOf';
import { runHistoryState } from '../workflows/runHistoryState';
import { aRunHistoryRow } from '../workflows/testing/aRunHistoryRow';
import { workRowsOf } from '../work/workRowsOf';
import { boardInputsOf } from './central/board/boardInputsOf';
import { NOW_SESSION, NOW_STARTED_AT, aNowAgent } from './central/now/testing/nowModelOf';
import { agentEntryOf } from './testing/spineFixtures';
import { agentRowStateOf } from './timeline/rowStatesOf';
import { runGroupKeyOf } from './runGroupKeyOf';
import { sessionRunCountsOf } from './sessionRunCountsOf';
import { sessionRunsOf } from './sessionRunsOf';
import { pageCountWordOf } from './pageCountWord';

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
  leadScene({ name: 'a Lead answering at rest', run: 'over', view: aView({ phase: 'answering' }) }),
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

const GROUP_OF: Readonly<Record<RunState, string>> = {
  needsYou: 'needsYou',
  running: 'running',
  queued: 'idle',
  stopped: 'idle',
  over: 'finished',
};

const PHONE_OF: Readonly<Record<RunState, string>> = {
  needsYou: 'waiting',
  running: 'running',
  queued: 'done',
  stopped: 'stopped',
  over: 'done',
};

const GLANCE_OF: Readonly<Record<RunState, ReadonlyArray<string>>> = {
  needsYou: ['waiting', 'failed', 'paused'],
  running: ['running'],
  queued: [],
  stopped: ['stopped', 'stopping'],
  over: ['done'],
};

const SIDEBAR_OF: Readonly<Record<RunState, ReadonlyArray<string>>> = {
  needsYou: ['asking', 'failed', 'paused'],
  running: ['running'],
  queued: [],
  stopped: ['stopped', 'stopping'],
  over: ['done'],
};

const HISTORY_OF: Readonly<Record<RunState, ReadonlyArray<string>>> = {
  needsYou: ['waiting', 'failed'],
  running: ['running'],
  queued: ['queued'],
  stopped: ['stopped'],
  over: ['done'],
};

const ROW_PHASE_OF: Readonly<Record<RunState, ReadonlyArray<string>>> = {
  needsYou: ['failed', 'waiting'],
  running: ['running'],
  queued: ['queued'],
  stopped: ['stopped', 'closed', 'failed', 'waiting'],
  over: ['done', 'closed', 'skipped'],
};

type SceneParams = {
  readonly scene: Scene;
};

const agentsOf = ({ scene }: SceneParams): ReadonlyArray<Agent> =>
  scene.replacement === null ? [scene.agent] : [scene.agent, scene.replacement];

const storeOf = ({ scene }: SceneParams) => ({
  sessionPhaseRuns: { [scene.agent.sessionId]: agentsOf({ scene }) },
  agentTurnState: {},
  autoTreeViews: scene.view === null ? {} : { [scene.agent.sessionId]: [scene.view] },
});

const endedOf = ({ scene }: SceneParams): ReadonlySet<AgentId> =>
  new Set(endedRunIdsOf({ state: storeOf({ scene }), sessionId: scene.agent.sessionId }));

const runsOf = ({ scene }: SceneParams) =>
  sessionRunsOf({
    agents: agentsOf({ scene }),
    kindOverride: {},
    autoViews: scene.view === null ? [] : [scene.view],
    questions: [],
    rootTurns: {},
    turnByAgentId: new Map(),
    mounts: [],
    projects: [],
    endedAgentIds: endedOf({ scene }),
  });

const leadFactsOf = ({ view }: { readonly view: AutoTreeView }) => ({
  phase: view.tree.phase,
  blockedReason: null,
  remainingUsd: null,
  isTurnLive: false,
  isAsking: false,
});

describe('one run state, every reader', () => {
  it.each(SCENES)('$name is ended exactly when the scene says so', (scene) => {
    expect(endedOf({ scene }).has(scene.agent.id)).toBe(scene.isEnded);
  });

  it.each(SCENES)('$name reads $run in the store, the Runs list and the Board', (scene) => {
    const stored = sessionRunStatesOf({
      state: storeOf({ scene }),
      sessionId: scene.agent.sessionId,
      endedAgentIds: endedOf({ scene }),
    });
    const row = runsOf({ scene }).find((candidate) => candidate.id === scene.agent.id);
    const board = boardInputsOf({
      agents: agentsOf({ scene }),
      questions: [],
      views: scene.view === null ? [] : [scene.view],
      runTurns: {},
      endedAgentIds: endedOf({ scene }),
    });
    const boardRun = [...board.leads, ...board.agents].find(
      (candidate) => candidate.id === scene.agent.id,
    );
    const counts = sessionRunCountsOf({ runs: row === undefined ? [] : [row] });

    expect(stored.find((entry) => entry.agentId === scene.agent.id)?.run).toBe(scene.run);
    expect(row?.run).toBe(scene.run);
    expect(row === undefined ? null : runGroupKeyOf({ run: row })).toBe(GROUP_OF[scene.run]);
    expect(counts.runningRuns).toBe(scene.run === 'running' ? 1 : 0);
    expect(counts.waitingRuns).toBe(scene.run === 'needsYou' ? 1 : 0);
    expect(boardRun?.isRunning).toBe(scene.run === 'running');
    expect(
      boardRun?.isBlocked === true ||
        (boardRun !== undefined && 'isPlanWaiting' in boardRun && boardRun.isPlanWaiting) ||
        boardRun?.isFailed === true,
    ).toBe(scene.run === 'needsYou');
  });

  it.each(SCENES)('$name reads $run on the phone, the glance and the Work page', (scene) => {
    const isEnded = endedOf({ scene }).has(scene.agent.id);
    const phone = agentStateFrom({
      turn: undefined,
      agent: scene.agent,
      view: scene.view ?? undefined,
      isEnded,
      isRunAsking: false,
    });
    expect(phone).toBe(
      scene.run === 'needsYou' && scene.agent.status === 'failed' ? 'failed' : PHONE_OF[scene.run],
    );
    if (scene.view === null) {
      return;
    }
    const glance = autoGlanceOf({
      view: scene.view,
      rootTurn: null,
      isEnded,
      isRunAsking: false,
    });
    expect(GLANCE_OF[scene.run]).toContain(glance.state);
    const work = workRowsOf({
      leads: [
        {
          treeId: scene.view.tree.id,
          sessionId: scene.agent.sessionId,
          sessionGoal: 'goal',
          projectId: null,
          projectIds: [],
          places: [],
          branches: [],
          view: scene.view,
        },
      ],
      runTurns: {},
      questions: [],
      endedAgentIds: endedOf({ scene }),
      filter: 'open',
    });
    expect(work.counts.working).toBe(scene.run === 'running' ? 1 : 0);
    expect(work.counts.needsYou).toBe(scene.run === 'needsYou' ? 1 : 0);
    expect(work.counts.finished).toBe(scene.run === 'over' ? 1 : 0);
  });

  it.each(SCENES.filter((scene) => scene.view !== null))(
    '$name reads $run in the sidebar, the Lead header and the history',
    (scene) => {
      const view = scene.view;
      if (view === null) {
        return;
      }
      const sidebar = autoTreeStatesOf({
        state: { ...storeOf({ scene }), autoTreeViews: { [scene.agent.sessionId]: [view] } },
        session: aSession({ id: scene.agent.sessionId }),
        agents: agentsOf({ scene }),
      }).find((entry) => entry.root.id === scene.agent.id);
      const header = autoTreeWordOf({
        view,
        rootTurn: null,
        isEnded: endedOf({ scene }).has(scene.agent.id),
        isRunAsking: false,
      });
      const history = runHistoryState({
        run: aRunHistoryRow({ overrides: { lead: leadFactsOf({ view }) } }),
        isEnded: endedOf({ scene }).has(scene.agent.id),
      });

      expect(SIDEBAR_OF[scene.run]).toContain(sidebar?.state);
      expect(header.run).toBe(scene.run);
      expect(header.word === 'Done').toBe(scene.run === 'over');
      if (view.delegations.length === 0 && view.artifacts.length === 0) {
        expect(HISTORY_OF[scene.run]).toContain(history.key);
      }
    },
  );

  it.each(SCENES.filter((scene) => scene.view === null))(
    '$name reads $run in its row word and its timeline row',
    (scene) => {
      const isEnded = endedOf({ scene }).has(scene.agent.id);
      const state = agentStateOf({
        agent: scene.agent,
        turn: undefined,
        openQuestions: [],
        isEnded,
      });
      const row = agentRowStateOf({ entry: agentEntryOf({ agent: scene.agent }), isEnded });

      expect(state.run).toBe(scene.run);
      expect(state.word === 'Idle').toBe(false);
      expect(ROW_PHASE_OF[scene.run]).toContain(row.phase);
    },
  );

  it('says "N running" or "N need you" and never a bare total', () => {
    const word = (page: 'runs', running: number, waiting: number) =>
      pageCountWordOf({
        page,
        facts: {
          changedFiles: 0,
          runs: 5,
          runningRuns: running,
          waitingRuns: waiting,
          artifacts: 0,
        },
      });

    expect(word('runs', 2, 0)).toBe('2 running');
    expect(word('runs', 2, 1)).toBe('1 needs you');
    expect(word('runs', 0, 3)).toBe('3 need you');
    expect(word('runs', 0, 0)).toBeNull();
  });
});
