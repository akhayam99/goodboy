import type { ProjectId, WorkspaceId } from '@goodboy/types';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { projectById } from '../../../store/slices/projects/projectIndex';
import { boardFilterApply } from './boardFilterOf';
import { workspaceLabelOf } from './workspaceLabelOf';

type FilterArgs = {
  readonly workspace?: WorkspaceId;
  readonly project?: ProjectId;
};

const NO_WORKSPACE = 'Open a workspace first.';
const NOT_HERE = "That project isn't in this workspace.";

export const BOARD_FILTER: AnyVoiceCommand = commandFromStoreWrite<FilterArgs>({
  command: {
    id: 'board.filter',
    area: 'sessions',
    page: 'anywhere',
    args: {
      project: { kind: 'project', isOptional: true },
      workspace: { kind: 'workspace', isOptional: true, isScreenDefault: true },
    },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'board.filter' },
    restoredText: 'Filter restored',
    phrases: {
      it: ['filtra la board per progetto', 'mostra solo le sessioni di un progetto'],
      en: ['filter the board by project', 'show only the sessions of one project'],
      es: ['filtra el tablero por proyecto'],
      fr: ['filtre le tableau par projet'],
      de: ['filtere das Board nach Projekt'],
    },
    pre: ({ args, state }) => {
      if (args.workspace === undefined) {
        return { reason: NO_WORKSPACE };
      }
      if (args.project === undefined) {
        return null;
      }
      const project = projectById(state.projects, args.project);
      return project?.workspaceId === args.workspace ? null : { reason: NOT_HERE };
    },
    describe: ({ args, state }) => {
      const project = projectById(state.projects, args.project);
      const where =
        args.workspace === undefined
          ? 'the board'
          : workspaceLabelOf({ state, workspaceId: args.workspace });
      return project === undefined
        ? `Clear the filter of ${where}`
        : `Show only ${project.name} on ${where}`;
    },
    run: async ({ args, env }) => {
      if (args.workspace === undefined) {
        return { isOk: false, reason: NO_WORKSPACE };
      }
      const state = env.getState();
      if (args.project === undefined) {
        return boardFilterApply({ state, workspaceId: args.workspace, next: [] });
      }
      const project = projectById(state.projects, args.project);
      if (project?.workspaceId !== args.workspace) {
        return { isOk: false, reason: NOT_HERE };
      }
      return boardFilterApply({ state, workspaceId: args.workspace, next: [project.id] });
    },
  },
});
