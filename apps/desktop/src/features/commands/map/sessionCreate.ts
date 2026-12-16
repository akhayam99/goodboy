import type { ProjectId } from '@goodboy/types';
import { projectById } from '../../../store/slices/projects/projectIndex';
import { draftGoalText } from '../../../store/slices/sessionDraft/draftGoalText';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type CreateArgs = {
  readonly project: ProjectId;
  readonly goal: string;
};

const NO_PROJECT = "That project isn't available.";

export const SESSION_CREATE: AnyVoiceCommand = commandFromStoreWrite<CreateArgs>({
  command: {
    id: 'session.create',
    area: 'sessions',
    page: 'anywhere',
    args: { project: { kind: 'project' }, goal: { kind: 'text' } },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'session.archive' },
    restoredText: 'New session archived',
    phrases: {
      it: ['crea una sessione vuota su ledger-core', 'crea una sessione vuota'],
      en: ['make an empty session on ledger-core', 'make an empty session'],
    },
    pre: ({ args, state }) => {
      if (projectById(state.projects, args.project) === undefined) {
        return { reason: NO_PROJECT };
      }
      return args.goal.trim() === '' ? { reason: 'Say what the session is for.' } : null;
    },
    describe: ({ args, state }) =>
      `Make an empty session on ${projectById(state.projects, args.project)?.name ?? 'the project'}: ${args.goal.trim()}`,
    run: async ({ args, env }) => {
      const state = env.getState();
      const project = projectById(state.projects, args.project);
      if (project === undefined) {
        return { isOk: false, reason: NO_PROJECT };
      }
      const goal = args.goal.trim();
      const session = await state.startSessionFromDraft({
        workspaceId: project.workspaceId,
        start: {
          kind: 'task',
          candidates: [],
          title: draftGoalText({ text: goal }),
          goal,
          mount: { projectId: project.id, reason: 'Picked by voice' },
        },
      });
      return {
        isOk: true,
        touched: [{ kind: 'session', id: session.id }],
        inverse: { args: { session: session.id } },
      };
    },
  },
});
