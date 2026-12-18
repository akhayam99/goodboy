import type { WorkspaceId } from '@goodboy/types';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { boardFilterApply, boardFilterOf } from './boardFilterOf';
import { workspaceLabelOf } from './workspaceLabelOf';

type ClearArgs = {
  readonly workspace?: WorkspaceId;
};

const NO_WORKSPACE = 'Open a workspace first.';
const NOT_FILTERED = 'The board has no filter.';

export const BOARD_CLEAR_FILTER: AnyVoiceCommand = commandFromStoreWrite<ClearArgs>({
  command: {
    id: 'board.clearFilter',
    area: 'sessions',
    page: 'anywhere',
    args: { workspace: { kind: 'workspace', isOptional: true, isScreenDefault: true } },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'board.filter' },
    restoredText: 'Filter restored',
    phrases: {
      it: ['togli il filtro dalla board', 'mostra tutte le sessioni'],
      en: ['clear the board filter', 'show all the sessions'],
      es: ['quita el filtro del tablero'],
      fr: ['retire le filtre du tableau'],
      de: ['entferne den Board-Filter'],
    },
    pre: ({ args, state }) => {
      if (args.workspace === undefined) {
        return { reason: NO_WORKSPACE };
      }
      return boardFilterOf({ state, workspaceId: args.workspace }).length === 0
        ? { reason: NOT_FILTERED }
        : null;
    },
    describe: ({ args, state }) =>
      `Clear the filter of ${args.workspace === undefined ? 'the board' : workspaceLabelOf({ state, workspaceId: args.workspace })}`,
    run: async ({ args, env }) => {
      if (args.workspace === undefined) {
        return { isOk: false, reason: NO_WORKSPACE };
      }
      return boardFilterApply({ state: env.getState(), workspaceId: args.workspace, next: [] });
    },
  },
});
