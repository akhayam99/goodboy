import { pluralize } from '../../utils/pluralize';
import type { NewWorkspace } from './useNewWorkspace';

export type WorkspaceAction = {
  readonly kind: 'submit' | 'choose';
  readonly label: string;
  readonly busyLabel: string;
  readonly isDisabled: boolean;
};

type Params = {
  readonly model: NewWorkspace;
};

export const workspaceActionOf = ({ model }: Params): WorkspaceAction | null => {
  const { mode, stage, draft, clone, code, isReading } = model;
  const name = draft.name.trim();
  switch (stage) {
    case 'found': {
      const found = code.marked?.name ?? '';
      return {
        kind: 'submit',
        label: draft.error === null ? `Use ${found}` : 'Retry',
        busyLabel: `Opening ${found}`,
        isDisabled: code.kept.length === 0 || clone.status !== 'idle',
      };
    }
    case 'folders':
    case 'scratch': {
      const create = mode === 'first-run' && name !== '' ? `Use ${name}` : 'Create workspace';
      return {
        kind: 'submit',
        label:
          draft.error !== null
            ? 'Retry'
            : mode === 'add'
              ? `Add ${pluralize(draft.folderCount, 'folder')}`
              : create,
        busyLabel: draft.hasTarget
          ? 'Adding folders'
          : `Creating ${name === '' ? 'workspace' : name}`,
        isDisabled: draft.block !== null || isReading,
      };
    }
    case 'drop':
      return {
        kind: 'choose',
        label: 'Choose folder',
        busyLabel: 'Reading folder',
        isDisabled: clone.status !== 'idle',
      };
    case 'looking':
    case 'nothing-found':
    case 'cloning':
      return null;
    default: {
      const unreachable: never = stage;
      return unreachable;
    }
  }
};
