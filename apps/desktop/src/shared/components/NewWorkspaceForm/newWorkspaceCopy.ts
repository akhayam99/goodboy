import type { NewWorkspaceMode } from './newWorkspaceMode';

type CopyParams = {
  readonly mode: Exclude<NewWorkspaceMode, 'first-run'>;
  readonly targetName: string;
};

export const copyOf = ({ mode, targetName }: CopyParams) => {
  switch (mode) {
    case 'new':
      return {
        title: 'New workspace',
        lede: 'Pick what you work on: a repository, or a folder that holds several. Drop one here too.',
      };
    case 'add':
      return {
        title: 'Add a folder',
        lede: `Agents read and edit files only inside the folders of ${targetName === '' ? 'this workspace' : targetName}.`,
      };
    default: {
      const unreachable: never = mode;
      return unreachable;
    }
  }
};
