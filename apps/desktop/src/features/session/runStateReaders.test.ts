// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { RunState } from '@goodboy/core/run-state';
import type { Agent, AgentId } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import type { AutoTreeView } from '../../store/slices/auto-view/state';
import { sessionRunStatesOf } from '../../store/runtime/live-work/sessionRunStatesOf';
import { autoGlanceOf } from '../auto/glance/autoGlanceOf';
import { aPlanRow, aView, FIXTURE_ROOT } from '../auto/testing/autoViewFixtures';
import { agentStateFrom } from '../companion/actions/targets';
import { agentStateOf } from '../workTreeModel/agentStateOf';
import { workRowsOf } from '../work/workRowsOf';
import { boardInputsOf } from './central/board/boardInputsOf';
import { NOW_SESSION, NOW_STARTED_AT, aNowAgent } from './central/now/testing/nowModelOf';
import { runGroupKeyOf } from './runGroupKeyOf';
import { sessionRunCountsOf } from './sessionRunCountsOf';
import { sessionRunsOf } from './sessionRunsOf';
import { pageCountWordOf } from './pageCountWord';

type Scene = Readonly<{
  name: string;
  run: RunState;
  agent: Agent;
  view: AutoTreeView | null;
  isEnded: boolean;
}>;

type LeadParams = {
  readonly name: string;
  readonly run: RunState;
  readonly view: AutoTreeView;
  readonly isEnded?: boolean;
};

const leadScene = ({ name, run, view, isEnded = false }: LeadParams): Scene => ({
  name,
  run,
  view,
  isEnded,
  agent: anAgent({
    id: FIXTURE_ROOT,
    sessionId: NOW_SESSION,
    kind: 'auto',
    name: 'Fix the team page header on mobile',
    status: 'running',
    startedAt: NOW_STARTED_AT,
  }),
});

type AgentParams = {
  readonly name: string;
  readonly run: RunState;
  readonly status: Agent['status'];
  readonly isEnded?: boolean;
};

const agentScene = ({ name, run, status, isEnded = false }: AgentParams): Scene => ({
  name,
  run,
  view: null,
  isEnded,
  agent: aNowAgent({
    key: 'scout',
    name: 'Which pages use the old wrapper?',
    status,
    kind: 'scout',
  }),
});

const SCENES: ReadonlyArray<Scene> = [
  leadScene({ name: 'a Lead deciding', run: 'running', view: aView({ phase: 'deciding' }) }),
  leadScene({
    name: 'a Lead with a plan waiting',
    run: 'needsYou',
    view: aView({ phase: 'waiting', artifacts: [aPlanRow()] }),
  }),
  leadScene({ name: 'a Lead at rest', run: 'over', view: aView({ phase: 'done' }) }),
  leadScene({ name: 'a Lead answering at rest', run: 'over', view: aView({ phase: 'answering' }) }),
  leadScene({ name: 'a Lead finished', run: 'over', view: aView({ phase: 'finished' }) }),
  leadScene({ name: 'a Lead stopped', run: 'stopped', view: aView({ phase: 'stopped' }) }),
  leadScene({
    name: 'a Lead stopped and replaced',
    run: 'over',
    view: aView({ phase: 'stopped' }),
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

type SceneParams = {
  readonly scene: Scene;
};

const endedOf = ({ scene }: SceneParams): ReadonlySet<AgentId> =>
  scene.isEnded ? new Set([scene.agent.id]) : new Set();

const runsOf = ({ scene }: SceneParams) =>
  sessionRunsOf({
    agents: [scene.agent],
    kindOverride: {},
    autoViews: scene.view === null ? [] : [scene.view],
    questions: [],
    rootTurns: {},
    turnByAgentId: new Map(),
    mounts: [],
    projects: [],
    endedAgentIds: endedOf({ scene }),
  });

describe('one run state, every reader', () => {
  it.each(SCENES)('$name reads $run in the store, the Runs list and the Board', (scene) => {
    const stored = sessionRunStatesOf({
      state: {
        sessionPhaseRuns: { [scene.agent.sessionId]: [scene.agent] },
        agentTurnState: {},
        autoTreeViews: scene.view === null ? {} : { [scene.agent.sessionId]: [scene.view] },
      },
      sessionId: scene.agent.sessionId,
      endedAgentIds: endedOf({ scene }),
    });
    const [row] = runsOf({ scene });
    const board = boardInputsOf({
      agents: [scene.agent],
      questions: [],
      views: scene.view === null ? [] : [scene.view],
      rootTurns: {},
      ownSpendByAgentId: new Map(),
      endedAgentIds: endedOf({ scene }),
      now: 0,
    });
    const boardRun = [...board.leads, ...board.agents][0];
    const counts = sessionRunCountsOf({ runs: row === undefined ? [] : [row] });

    expect(stored.map((entry) => entry.run)).toEqual([scene.run]);
    expect(row?.run).toBe(scene.run);
    expect(row === undefined ? null : runGroupKeyOf({ run: row })).toBe(GROUP_OF[scene.run]);
    expect(counts.runningRuns).toBe(scene.run === 'running' ? 1 : 0);
    expect(counts.waitingRuns).toBe(scene.run === 'needsYou' ? 1 : 0);
    expect(boardRun?.isRunning).toBe(scene.run === 'running');
    expect(boardRun?.isBlocked === true || boardRun?.isFailed === true).toBe(
      scene.run === 'needsYou',
    );
  });

  it.each(SCENES)('$name reads $run on the phone, the glance and the Work page', (scene) => {
    const phone = agentStateFrom({
      turn: undefined,
      agent: scene.agent,
      view: scene.view ?? undefined,
      isEnded: scene.isEnded,
    });
    expect(phone).toBe(
      scene.run === 'needsYou' && scene.agent.status === 'failed' ? 'failed' : PHONE_OF[scene.run],
    );
    if (scene.view === null) {
      return;
    }
    const glance = autoGlanceOf({ view: scene.view, rootTurn: null });
    if (!scene.isEnded) {
      expect(GLANCE_OF[scene.run]).toContain(glance.state);
    }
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
      rootTurns: {},
      filter: 'open',
    });
    if (!scene.isEnded) {
      expect(work.counts.working).toBe(scene.run === 'running' ? 1 : 0);
      expect(work.counts.needsYou).toBe(scene.run === 'needsYou' ? 1 : 0);
      expect(work.counts.finished).toBe(scene.run === 'over' ? 1 : 0);
    }
  });

  it.each(SCENES.filter((scene) => scene.view === null))(
    '$name reads $run in its row word',
    (scene) => {
      const state = agentStateOf({
        agent: scene.agent,
        turn: undefined,
        openQuestions: [],
        isEnded: scene.isEnded,
      });

      expect(state.run).toBe(scene.run);
      expect(state.word === 'Idle').toBe(false);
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
