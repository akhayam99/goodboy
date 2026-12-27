import type { Project, ProjectId, WorkspaceId } from '@goodboy/types';
import { projectById } from '../../../store/slices/projects/projectIndex';
import type { AppStore } from '../../../store/store';
import { MAX_GOAL_LENGTH } from '../../companion/actions/startState';
import type { Blocked } from '../blocked';
import { areWordsSaid } from '../areWordsSaid';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { launchNewSession, type LaunchPorts } from './launchNewSession';
import { presetOf } from './presetOf';
import { startLimitUsdOf } from './startLimitUsdOf';

type StartArgs = {
  readonly project?: ProjectId;
  readonly workspace?: WorkspaceId;
  readonly goal: string;
  readonly workflow?: string;
};

type SessionStartParams = {
  readonly ports: LaunchPorts;
};

type Place = {
  readonly workspaceId: WorkspaceId;
  readonly project: Project | null;
};

type PlaceParams = {
  readonly state: AppStore;
  readonly args: StartArgs;
};

const NO_PROJECT = "That project isn't available.";

const NO_WORKSPACE = 'Open a workspace first.';

const NO_WORKFLOW = "That workflow can't start a session.";

const startPlaceOf = ({ state, args }: PlaceParams): Place | Blocked => {
  if (args.project !== undefined) {
    const project = projectById(state.projects, args.project);
    return project === undefined
      ? { reason: NO_PROJECT }
      : { workspaceId: project.workspaceId, project };
  }
  return args.workspace === undefined
    ? { reason: NO_WORKSPACE }
    : { workspaceId: args.workspace, project: null };
};

export const sessionStartOf = ({ ports }: SessionStartParams): AnyVoiceCommand =>
  commandFromStoreWrite<StartArgs>({
    command: {
      id: 'session.start',
      area: 'sessions',
      page: 'anywhere',
      args: {
        project: { kind: 'project', isOptional: true },
        workspace: { kind: 'workspace', isOptional: true, isScreenDefault: true },
        goal: { kind: 'text', ownWords: 'goal' },
        workflow: { kind: 'workflow', isOptional: true },
      },
      effect: 'spend',
      risk: 'confirm',
      undo: 'none',
      verb: 'Start',
      canRunWhenSaid: true,
      isSaid: ({ args, said }) => areWordsSaid({ text: args.goal, said }),
      phrases: {
        it: [
          'avvia una sessione su payments-api per sistemare i retry',
          'avvia il Lead su payments-api per sistemare i retry',
          'fai partire una sessione su ledger-core per aggiungere un export CSV',
          'avvia una sessione per sistemare i retry',
        ],
        en: [
          'start a session on payments-api to fix the retries',
          'start the lead on payments-api to fix the retries',
          'kick off a session on ledger-core to add a CSV export',
          'start a session to fix the retries',
        ],
      },
      pre: ({ args, state }) => {
        const place = startPlaceOf({ state, args });
        if ('reason' in place) {
          return place;
        }
        const goal = args.goal.trim();
        if (goal === '') {
          return { reason: 'Say what the session is for.' };
        }
        if (goal.length > MAX_GOAL_LENGTH) {
          return { reason: 'The goal is too long.' };
        }
        const workflowId = args.workflow;
        if (workflowId === undefined) {
          return null;
        }
        return presetOf({ state, workspaceId: place.workspaceId, workflowId }) === null
          ? { reason: NO_WORKFLOW }
          : null;
      },
      describe: ({ args, state }) => {
        const place = startPlaceOf({ state, args });
        if ('reason' in place) {
          return 'Start a session';
        }
        const limit = startLimitUsdOf({ state, workspaceId: place.workspaceId });
        const spend = limit === null ? 'with no limit' : `with a $${limit.toFixed(2)} limit`;
        const preset =
          args.workflow === undefined
            ? null
            : presetOf({ state, workspaceId: place.workspaceId, workflowId: args.workflow });
        const how = preset === null ? 'the Lead' : `the ${preset.name} workflow`;
        const where = place.project === null ? '' : ` on ${place.project.name}`;
        return `Start ${how}${where} ${spend}: ${args.goal.trim()}`;
      },
      run: async ({ args, env }) => {
        const state = env.getState();
        const place = startPlaceOf({ state, args });
        if ('reason' in place) {
          return { isOk: false, reason: place.reason };
        }
        const preset =
          args.workflow === undefined
            ? null
            : presetOf({ state, workspaceId: place.workspaceId, workflowId: args.workflow });
        if (args.workflow !== undefined && preset === null) {
          return { isOk: false, reason: NO_WORKFLOW };
        }
        return launchNewSession({
          state,
          getState: env.getState,
          ports,
          workspaceId: place.workspaceId,
          projectId: place.project?.id ?? null,
          goal: args.goal.trim(),
          title: null,
          preset,
          externalTask: null,
        });
      },
    },
  });
