import { toolClassOf } from '@goodboy/core/permissions';
import { worktreeKeepsChange } from '../../worktree/worktreeKeepsChange';
import type { RunFolder } from '../projections/folderLabelled';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
  readonly folder: RunFolder | null;
};

export const isKeptChange = async ({ toolName, input, folder }: Params): Promise<boolean> => {
  if (toolClassOf({ toolName }) !== 'edit') {
    return true;
  }
  const fields = Object(input);
  const path: unknown = Reflect.get(fields, 'file_path') ?? Reflect.get(fields, 'notebook_path');
  if (folder === null || typeof path !== 'string') {
    return false;
  }
  try {
    return await worktreeKeepsChange({ worktreePath: folder.path, path });
  } catch (error) {
    console.error('[bridge] reading if a change is kept failed', error);
    return false;
  }
};
