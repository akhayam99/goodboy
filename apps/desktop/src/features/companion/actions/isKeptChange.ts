import { askReader } from '../../../shared/platform/askReader';
import { editPathOf } from '../../permissions/commandText/editPathOf';
import { worktreeChangeFacts } from '../../worktree/worktreeChangeFacts';
import type { RunFolder } from '../projections/folderLabelled';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
  readonly folder: RunFolder | null;
};

export const isKeptChange = async ({ toolName, input, folder }: Params): Promise<boolean> => {
  if (askReader().toolClassOf({ toolName }) !== 'edit') {
    return true;
  }
  const path = editPathOf({ toolName, input });
  if (folder === null || path === null) {
    return false;
  }
  try {
    const isReplaced = toolName === 'Write';
    const { isKept, isSaved } = await worktreeChangeFacts({
      worktreePath: folder.path,
      path,
      isReplaced,
    });
    return isKept && isSaved;
  } catch (error) {
    console.error('[bridge] reading if a change is kept failed', error);
    return false;
  }
};
