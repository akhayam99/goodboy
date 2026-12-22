import {
  brandId,
  type Agent,
  type IsoDateTime,
  type Session,
  type SessionId,
  type Workflow,
  type WorkflowId,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import type { PaneNode } from '@goodboy/ui';
import { useAwayAlertsStore } from '../../../../../features/notifications/away/awayAlertsStore';
import { EMPTY_FOCUS } from '../../../../../store/slices/navigation/types';
import type { RebaseAllRun } from '../../../../../store/slices/rebaseAll/types';
import type { AppStore } from '../../../../../store/store';
import type { WorldBuilder, WorldParams } from './caseWorld';
import { questionOf } from './questionOf';
import { trackerSourcesOf } from './trackerSourcesOf';
import { worldOf } from './worldOf';

type FxParams = Pick<WorldParams, 'fx'>;

const FINISHED = brandId<IsoDateTime>({ value: '2026-12-15T10:40:00.000Z' });
const VIEWED = brandId<IsoDateTime>({ value: '2026-12-15T10:50:00.000Z' });

const PINNED_ORDER: ReadonlySet<string> = new Set([
  'session.unpin',
  'session.pinnedUp',
  'session.pinnedDown',
  'session.prev',
]);

const pinsOf = ({ fx }: FxParams): Partial<AppStore> => ({
  sessionPins: {
    [fx.workspace.id]: [fx.s3, fx.s2, fx.s1].map((session, index) => ({
      id: session.id,
      at: index + 1,
    })),
  },
});

type SessionParams = {
  readonly session: Session;
};

type SplitParams = {
  readonly axis: 'row' | 'column';
  readonly ids: ReadonlyArray<SessionId>;
};

const splitOf = ({ axis, ids }: SplitParams): PaneNode => ({
  kind: 'split',
  axis,
  weights: ids.map(() => 1 / ids.length),
  children: ids.map((id) => ({ kind: 'leaf', id })),
});

type StageParams = FxParams & {
  readonly axis: 'row' | 'column';
};

const stageOf = ({ fx, axis }: StageParams): Partial<AppStore> => ({
  shellStage: {
    [fx.workspace.id]: splitOf({ axis, ids: [fx.s1.id, fx.s2.id, fx.s3.id] }),
  },
});

type ReviewerParams = FxParams & {
  readonly change: Partial<Agent>;
};

const reviewerOf = ({ fx, change }: ReviewerParams): Partial<AppStore> => ({
  agentTurnState: {},
  sessionPhaseRuns: { ...fx.state.sessionPhaseRuns, [fx.s2.id]: [{ ...fx.a2, ...change }] },
});

const featureWorkflowOf = ({ fx }: FxParams): Workflow => ({
  id: brandId<WorkflowId>({ value: 'workflow-feature' }),
  workspaceId: fx.workspace.id,
  name: 'Feature',
  isPreset: true,
  description: '',
  steps: [],
  createdAt: FINISHED,
  updatedAt: FINISHED,
});

const placesOf = ({ fx }: FxParams): Partial<AppStore> => ({
  navigation: {
    [fx.workspace.id]: {
      index: 1,
      entries: [fx.s1.id, fx.s2.id, fx.s3.id].map((sessionId) => ({
        workspaceId: fx.workspace.id,
        place: {
          at: 'session',
          sessionId,
          view: { lens: null, agentId: null, target: null },
        },
        studio: null,
        focus: EMPTY_FOCUS,
      })),
    },
  },
});

const refundsOf = ({ fx }: FxParams): Session =>
  aSession({
    workspaceId: fx.workspace.id,
    goal: 'Split the refunds into two batches',
    activeProjectId: fx.payments.id,
  });

const runOf = ({ session }: SessionParams): RebaseAllRun => ({
  id: `rebase-${session.id}`,
  sessionId: session.id,
  startedAt: 1,
  shouldTidy: false,
  isAborted: false,
  phase: 'running',
  branches: [],
  autoAgentId: null,
  error: null,
});

const undoOf = (): Partial<AppStore> => ({
  undoStack: [
    {
      id: 'undo-rename',
      undo: async () => true,
      conflictMessage: 'That change can no longer be undone.',
    },
  ],
});

export const boardWorld: WorldBuilder = ({ fx, evalCase, commandId }) => {
  if (PINNED_ORDER.has(commandId)) {
    return worldOf({ state: pinsOf({ fx }) });
  }
  switch (commandId) {
    case 'session.abortRebaseAll':
      return worldOf({
        state: {
          rebaseAllRuns: {
            [fx.s1.id]: runOf({ session: fx.s1 }),
            [fx.s2.id]: runOf({ session: fx.s2 }),
          },
        },
      });
    case 'nav.back':
    case 'nav.forward':
      return worldOf({ state: placesOf({ fx }) });
    case 'app.undo':
      return worldOf({ state: undoOf() });
    case 'ask.status':
      return worldOf({
        state: {
          trackerSources: trackerSourcesOf({ fx }),
          ...(evalCase.id === 'ask-09' && {
            sessions: [...(fx.state.sessions ?? []), refundsOf({ fx })],
          }),
        },
      });
    case 'session.nextNeedsYou':
      return worldOf({
        state: {
          sessionOpenQuestions: {
            [fx.s1.id]: [questionOf({ sessionId: fx.s1.id, agentId: fx.a1.id })],
          },
        },
      });
    case 'session.markRead':
      return worldOf({
        state: reviewerOf({ fx, change: { status: 'completed', lastFinishedAt: FINISHED } }),
      });
    case 'session.markUnread':
      return worldOf({
        state: reviewerOf({
          fx,
          change: { status: 'completed', lastFinishedAt: FINISHED, lastViewedAt: VIEWED },
        }),
      });
    case 'session.maximize':
    case 'session.moveLeft':
    case 'session.moveRight':
      return worldOf({ state: stageOf({ fx, axis: 'row' }) });
    case 'session.moveAbove':
    case 'session.moveBelow':
      return worldOf({ state: stageOf({ fx, axis: 'column' }) });
    case 'session.restore':
      return worldOf({
        state: {
          sessions: (fx.state.sessions ?? []).map((session) =>
            session.id === fx.s2.id ? { ...session, archivedAt: FINISHED } : session,
          ),
        },
      });
    case 'session.clearLimit':
      return worldOf({
        state: {
          sessionBudgets: {
            [fx.s2.id]: { sessionId: fx.s2.id, softCapUsd: 20, onExceed: 'warn', warnRatio: 0.8 },
          },
        },
      });
    case 'session.writeFromWork':
      return worldOf({
        state: {
          sessionExternalTasks: {
            ...fx.state.sessionExternalTasks,
            [fx.s1.id]: (fx.state.sessionExternalTasks?.[fx.s2.id] ?? []).map((task) => ({
              ...task,
              sessionId: fx.s1.id,
            })),
          },
        },
      });
    case 'session.startRun':
      return worldOf({
        state: { phaseTemplates: { [fx.workspace.id]: [featureWorkflowOf({ fx })] } },
      });
    case 'setting.set':
      return worldOf({
        state: {},
        warm: async () => {
          useAwayAlertsStore.getState().setBannerChoice({ choice: 'on' });
        },
      });
    default:
      return null;
  }
};
