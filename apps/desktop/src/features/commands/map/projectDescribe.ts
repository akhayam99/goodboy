import type { ProjectId } from '@goodboy/types';
import { projectById } from '../../../store/slices/projects/projectIndex';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type DescribeArgs = {
  readonly project: ProjectId;
  readonly text: string;
};

const NO_PROJECT = "That project isn't available.";
const MAX_LENGTH = 120;

export const PROJECT_DESCRIBE: AnyVoiceCommand = commandFromStoreWrite<DescribeArgs>({
  command: {
    id: 'project.describe',
    area: 'projects',
    page: 'anywhere',
    args: { project: { kind: 'project' }, text: { kind: 'text' } },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'project.describe' },
    restoredText: 'Old description restored',
    phrases: {
      it: ['cambia la descrizione di ledger-core in motore dei pagamenti'],
      en: ['set the description of ledger-core to the payout engine'],
    },
    pre: ({ args, state }) => {
      if (projectById(state.projects, args.project) === undefined) {
        return { reason: NO_PROJECT };
      }
      return args.text.trim().length > MAX_LENGTH
        ? { reason: `Keep the description under ${MAX_LENGTH} characters.` }
        : null;
    },
    describe: ({ args, state }) => {
      const name = projectById(state.projects, args.project)?.name ?? 'the project';
      const text = args.text.trim();
      return text === ''
        ? `Clear the description of ${name}`
        : `Set the description of ${name} to: ${text}`;
    },
    run: async ({ args, env }) => {
      const state = env.getState();
      const project = projectById(state.projects, args.project);
      if (project === undefined) {
        return { isOk: false, reason: NO_PROJECT };
      }
      const before = project.description ?? '';
      await state.describeProject({ projectId: project.id, description: args.text });
      return {
        isOk: true,
        touched: [{ kind: 'project', id: project.id }],
        inverse: { args: { project: project.id, text: before } },
      };
    },
  },
});
