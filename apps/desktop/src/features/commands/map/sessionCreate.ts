import type { ProjectId } from '@goodboy/types';
import { projectById } from '../../../store/slices/projects/projectIndex';
import { lensPlace } from '../../../store/slices/navigation/canonicalLocation';
import { draftGoalText } from '../../../store/slices/sessionDraft/draftGoalText';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type CreateArgs = {
  readonly project: ProjectId;
  readonly goal?: string;
};

type GoalParams = {
  readonly args: CreateArgs;
};

const NO_PROJECT = "That project isn't available.";

const spokenGoalOf = ({ args }: GoalParams): string => (args.goal ?? '').trim();

export const SESSION_CREATE: AnyVoiceCommand = commandFromStoreWrite<CreateArgs>({
  command: {
    id: 'session.create',
    area: 'sessions',
    page: 'anywhere',
    args: {
      project: { kind: 'project' },
      goal: { kind: 'text', isOptional: true, ownWords: 'goal' },
    },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'session.archive' },
    restoredText: 'New session archived',
    phrases: {
      it: [
        'crea una sessione su ledger-core',
        'prepara una sessione su ledger-core',
        'prepara una sessione senza partire',
        'nuova sessione su ledger-core per aggiungere un export CSV',
        'crea una sessione su ledger-core per aggiungere un export CSV',
      ],
      en: [
        'make a session on ledger-core',
        'set up an empty session on payments-api',
        'set up a session without starting it',
        'new session on ledger-core to add a CSV export',
        'make a session on ledger-core to add a CSV export',
      ],
    },
    pre: ({ args, state }) =>
      projectById(state.projects, args.project) === undefined ? { reason: NO_PROJECT } : null,
    describe: ({ args, state }) => {
      const name = projectById(state.projects, args.project)?.name ?? 'the project';
      const goal = spokenGoalOf({ args });
      return goal === ''
        ? `Make an empty session on ${name}`
        : `Make a session on ${name} with a draft: ${goal}`;
    },
    run: async ({ args, env }) => {
      const state = env.getState();
      const project = projectById(state.projects, args.project);
      if (project === undefined) {
        return { isOk: false, reason: NO_PROJECT };
      }
      const goal = spokenGoalOf({ args });
      const { session } = await state.createSession({
        workspaceId: project.workspaceId,
        goal: '',
        omitGoalSlot: true,
        ...(goal === '' ? {} : { title: draftGoalText({ text: goal }) }),
        projectId: project.id,
        projectReason: 'Picked by voice',
      });
      if (goal !== '') {
        env.getState().setSessionStartDraft({ sessionId: session.id, text: goal });
      }
      const after = env.getState();
      if (after.currentWorkspaceId === project.workspaceId) {
        after.navigate({ to: lensPlace({ state: after, sessionId: session.id, lens: null }) });
      }
      return {
        isOk: true,
        touched: [{ kind: 'session', id: session.id }],
        inverse: { args: { session: session.id } },
      };
    },
  },
});
