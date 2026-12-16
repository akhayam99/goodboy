import {
  DEFAULT_WORKFLOW_RULES,
  type ProjectId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { projectById } from '../../../store/slices/projects/projectIndex';
import type { AppStore } from '../../../store/store';
import type { StartPorts } from '../../companion/actions/handlerTypes';
import { ACCESS_MODE } from '../../companion/actions/startSession';
import { MAX_GOAL_LENGTH } from '../../companion/actions/startState';
import { phoneStartLimitOf } from '../../companion/actions/phoneStartLimitOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type StartArgs = {
  readonly project: ProjectId;
  readonly goal: string;
};

type LimitParams = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
};

type SessionStartParams = {
  readonly ports: Pick<StartPorts, 'launch' | 'discard'>;
};

const NO_PROJECT = "That project isn't available.";

const limitUsdOf = ({ state, workspaceId }: LimitParams): number | null =>
  (state.workspaceOverrides[workspaceId]?.workflowRules ?? DEFAULT_WORKFLOW_RULES).spendLimitUsd;

export const sessionStartOf = ({ ports }: SessionStartParams): AnyVoiceCommand =>
  commandFromStoreWrite<StartArgs>({
    command: {
      id: 'session.start',
      area: 'sessions',
      page: 'anywhere',
      args: { project: { kind: 'project' }, goal: { kind: 'text' } },
      effect: 'spend',
      risk: 'confirm',
      undo: 'none',
      verb: 'Start',
      phrases: {
        it: [
          'avvia una sessione su payments-api per sistemare i retry',
          'avvia il Lead su payments-api per sistemare i retry',
          'fai partire una sessione su ledger-core per aggiungere un export CSV',
        ],
        en: [
          'start a session on payments-api to fix the retries',
          'start the lead on payments-api to fix the retries',
          'kick off a session on ledger-core to add a CSV export',
        ],
      },
      pre: ({ args, state }) => {
        if (projectById(state.projects, args.project) === undefined) {
          return { reason: NO_PROJECT };
        }
        const goal = args.goal.trim();
        if (goal === '') {
          return { reason: 'Say what the session is for.' };
        }
        return goal.length > MAX_GOAL_LENGTH ? { reason: 'The goal is too long.' } : null;
      },
      describe: ({ args, state }) => {
        const project = projectById(state.projects, args.project);
        if (project === undefined) {
          return 'Start a session';
        }
        const limit = limitUsdOf({ state, workspaceId: project.workspaceId });
        const spend = limit === null ? 'with no limit' : `with a $${limit.toFixed(2)} limit`;
        return `Start the Lead on ${project.name} ${spend}: ${args.goal.trim()}`;
      },
      run: async ({ args, env }) => {
        const state = env.getState();
        const project = projectById(state.projects, args.project);
        if (project === undefined) {
          return { isOk: false, reason: NO_PROJECT };
        }
        const goal = args.goal.trim();
        const defaultUsd = limitUsdOf({ state, workspaceId: project.workspaceId });
        const created: { sessionId: SessionId | null } = { sessionId: null };
        try {
          const { session } = await state.createSession({
            workspaceId: project.workspaceId,
            projectId: project.id,
            shouldPickFolders: true,
            goal,
          });
          created.sessionId = session.id;
          await ports.launch({
            sessionId: session.id,
            mode: ACCESS_MODE.askFirst,
            startKind: 'lead',
            preset: null,
            ask: goal,
            limit: phoneStartLimitOf({ limitUsd: null, defaultUsd }),
            level: null,
          });
          return { isOk: true, touched: [{ kind: 'session', id: session.id }] };
        } catch (error) {
          console.error('[voice] session.start failed', error);
          const sessionId = created.sessionId;
          if (sessionId !== null) {
            await ports.discard({ sessionId }).catch((discardError: unknown) => {
              console.error('[voice] session.start discard failed', discardError);
            });
          }
          return { isOk: false, reason: 'The session did not start. Nothing was kept.' };
        }
      },
    },
  });
