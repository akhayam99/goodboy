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
      it: ['crea una sessione su ledger-core', 'prepara una sessione senza partire'],
      en: ['make a session on ledger-core', 'set up a session without starting it'],
    },
    pre: ({ args, state }) => {
      if (projectById(state.projects, args.project) === undefined) {
        return { reason: NO_PROJECT };
      }
      return args.goal.trim() === '' ? { reason: 'Say what the session is for.' } : null;
    },
    describe: ({ args, state }) =>
      `Make a session on ${projectById(state.projects, args.project)?.name ?? 'the project'} with a draft: ${args.goal.trim()}`,
    run: async ({ args, env }) => {
      const state = env.getState();
      const project = projectById(state.projects, args.project);
      if (project === undefined) {
        return { isOk: false, reason: NO_PROJECT };
      }
      const goal = args.goal.trim();
      const { session } = await state.createSession({
        workspaceId: project.workspaceId,
        goal: '',
        omitGoalSlot: true,
        title: draftGoalText({ text: goal }),
        projectId: project.id,
        projectReason: 'Picked by voice',
      });
      env.getState().setSessionStartDraft({ sessionId: session.id, text: goal });
      return {
        isOk: true,
        touched: [{ kind: 'session', id: session.id }],
        inverse: { args: { session: session.id } },
      };
    },
  },
});
