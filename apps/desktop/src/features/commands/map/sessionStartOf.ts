import type { ProjectId } from '@goodboy/types';
import { projectById } from '../../../store/slices/projects/projectIndex';
import { MAX_GOAL_LENGTH } from '../../companion/actions/startState';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { launchNewSession, type LaunchPorts } from './launchNewSession';
import { presetOf } from './presetOf';
import { startLimitUsdOf } from './startLimitUsdOf';

type StartArgs = {
  readonly project: ProjectId;
  readonly goal: string;
  readonly workflow?: string;
};

type SessionStartParams = {
  readonly ports: LaunchPorts;
};

const NO_PROJECT = "That project isn't available.";

const NO_WORKFLOW = "That workflow can't start a session.";

export const sessionStartOf = ({ ports }: SessionStartParams): AnyVoiceCommand =>
  commandFromStoreWrite<StartArgs>({
    command: {
      id: 'session.start',
      area: 'sessions',
      page: 'anywhere',
      args: {
        project: { kind: 'project' },
        goal: { kind: 'text' },
        workflow: { kind: 'workflow', isOptional: true },
      },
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
        const project = projectById(state.projects, args.project);
        if (project === undefined) {
          return { reason: NO_PROJECT };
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
        return presetOf({ state, workspaceId: project.workspaceId, workflowId }) === null
          ? { reason: NO_WORKFLOW }
          : null;
      },
      describe: ({ args, state }) => {
        const project = projectById(state.projects, args.project);
        if (project === undefined) {
          return 'Start a session';
        }
        const limit = startLimitUsdOf({ state, workspaceId: project.workspaceId });
        const spend = limit === null ? 'with no limit' : `with a $${limit.toFixed(2)} limit`;
        const preset =
          args.workflow === undefined
            ? null
            : presetOf({ state, workspaceId: project.workspaceId, workflowId: args.workflow });
        const how = preset === null ? 'the Lead' : `the ${preset.name} workflow`;
        return `Start ${how} on ${project.name} ${spend}: ${args.goal.trim()}`;
      },
      run: async ({ args, env }) => {
        const state = env.getState();
        const project = projectById(state.projects, args.project);
        if (project === undefined) {
          return { isOk: false, reason: NO_PROJECT };
        }
        const preset =
          args.workflow === undefined
            ? null
            : presetOf({ state, workspaceId: project.workspaceId, workflowId: args.workflow });
        if (args.workflow !== undefined && preset === null) {
          return { isOk: false, reason: NO_WORKFLOW };
        }
        return launchNewSession({
          state,
          ports,
          workspaceId: project.workspaceId,
          projectId: project.id,
          goal: args.goal.trim(),
          preset,
          externalTask: null,
        });
      },
    },
  });
