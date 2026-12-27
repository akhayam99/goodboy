import type { SessionId } from '@goodboy/types';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { MAX_GOAL_LENGTH } from '../../companion/actions/startState';
import { phoneStartLimitOf } from '../../companion/actions/phoneStartLimitOf';
import { areWordsSaid } from '../areWordsSaid';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { LaunchPorts } from './launchNewSession';
import { isSessionMeant } from './isSessionMeant';
import { presetOf } from './presetOf';
import { sessionLabelOf } from './sessionLabelOf';
import { startLimitUsdOf } from './startLimitUsdOf';

type StartRunArgs = {
  readonly session: SessionId;
  readonly goal: string;
  readonly workflow?: string;
};

type Params = {
  readonly ports: Pick<LaunchPorts, 'launch'>;
};

const GONE = "That session isn't available.";

const NO_WORKFLOW = "That workflow can't start a run.";

export const sessionStartRunOf = ({ ports }: Params): AnyVoiceCommand =>
  commandFromStoreWrite<StartRunArgs>({
    command: {
      id: 'session.startRun',
      area: 'sessions',
      page: 'anywhere',
      args: {
        session: { kind: 'session', isScreenDefault: true },
        goal: { kind: 'text', ownWords: 'goal' },
        workflow: { kind: 'workflow', isOptional: true },
      },
      effect: 'spend',
      risk: 'confirm',
      undo: 'none',
      verb: 'Start',
      canRunWhenSaid: true,
      isSaid: ({ args, state, said }) =>
        areWordsSaid({ text: args.goal, said }) &&
        isSessionMeant({ state, sessionId: args.session, goal: args.goal, said }),
      phrases: {
        it: [
          'fai partire un run qui per aggiungere i test della guardia',
          'lancia il workflow feature in questa sessione',
          'avvia un altro giro in questa sessione',
        ],
        en: [
          'start a run here to add tests for the retry guard',
          'run the feature workflow in this session',
          'start another run in this session',
        ],
      },
      pre: ({ args, state }) => {
        const session = sessionById(state.sessions, args.session);
        if (session === undefined || session.archivedAt != null) {
          return { reason: GONE };
        }
        const goal = args.goal.trim();
        if (goal === '') {
          return { reason: 'Say what the run is for.' };
        }
        if (goal.length > MAX_GOAL_LENGTH) {
          return { reason: 'The goal is too long.' };
        }
        const workflowId = args.workflow;
        if (workflowId === undefined) {
          return null;
        }
        return presetOf({ state, workspaceId: session.workspaceId, workflowId }) === null
          ? { reason: NO_WORKFLOW }
          : null;
      },
      describe: ({ args, state }) => {
        const session = sessionById(state.sessions, args.session);
        const label = sessionLabelOf({ state, sessionId: args.session });
        const preset =
          session === undefined || args.workflow === undefined
            ? null
            : presetOf({ state, workspaceId: session.workspaceId, workflowId: args.workflow });
        const how = preset === null ? 'the Lead' : `the ${preset.name} workflow`;
        return `Start ${how} in ${label}: ${args.goal.trim()}`;
      },
      run: async ({ args, env }) => {
        const state = env.getState();
        const session = sessionById(state.sessions, args.session);
        if (session === undefined || session.archivedAt != null) {
          return { isOk: false, reason: GONE };
        }
        const preset =
          args.workflow === undefined
            ? null
            : presetOf({ state, workspaceId: session.workspaceId, workflowId: args.workflow });
        if (args.workflow !== undefined && preset === null) {
          return { isOk: false, reason: NO_WORKFLOW };
        }
        const defaultUsd = startLimitUsdOf({ state, workspaceId: session.workspaceId });
        try {
          await ports.launch({
            sessionId: session.id,
            mode: null,
            startKind: preset === null ? 'lead' : 'leadPlan',
            preset,
            ask: args.goal.trim(),
            limit: phoneStartLimitOf({ limitUsd: null, defaultUsd }),
            level: null,
          });
        } catch {
          return { isOk: false, reason: 'The run did not start.' };
        }
        return { isOk: true, touched: [{ kind: 'session', id: session.id }] };
      },
    },
  });
