import type { FolderPurpose, Project } from '@goodboy/types';
import { makeFirstCommit } from '../../../shared/lib/folderGit';
import { CommandError } from '../../../shared/lib/invokeCommand';
import { projectFolderCreate } from '../../../shared/lib/repo';
import { readStartingPlace } from '../folder-purpose/readStartingPlace';
import type { FolderGitChoice } from '../folder-purpose/state';
import type { NewWorkspaceFolder } from './createWorkspaceWithFolders';

export type PreparedFolder = {
  readonly rootPath: string;
  readonly kind: Project['kind'];
  readonly baseBranch: string | null;
  readonly gitChoice: FolderGitChoice | null;
  readonly purpose: FolderPurpose | null;
};

type Params = {
  readonly folder: NewWorkspaceFolder;
};

type ScratchParams = {
  readonly parentPath: string;
  readonly name: string;
};

const ALREADY_EXISTS = 'already_exists';

const createScratchFolder = async ({
  parentPath,
  name,
}: ScratchParams): Promise<PreparedFolder> => {
  const created = await projectFolderCreate({ parentPath, name }).catch((error: unknown) => {
    if (error instanceof CommandError && error.kind === ALREADY_EXISTS) {
      throw new Error(`${name} already exists in ${parentPath}. Pick another name.`);
    }
    throw error;
  });
  return {
    rootPath: created.rootPath,
    kind: 'folder',
    baseBranch: null,
    gitChoice: null,
    purpose: 'code',
  };
};

export const prepareFolder = async ({ folder }: Params): Promise<PreparedFolder> => {
  switch (folder.kind) {
    case 'repository': {
      const { kind, gitChoice } = await readStartingPlace({ path: folder.rootPath });
      return {
        rootPath: folder.rootPath,
        kind,
        baseBranch: kind === 'repo' ? folder.defaultBranch : null,
        gitChoice,
        purpose: kind === 'repo' ? null : 'code',
      };
    }
    case 'plain':
      return {
        rootPath: folder.rootPath,
        kind: 'folder',
        baseBranch: null,
        gitChoice: null,
        purpose: folder.purpose ?? null,
      };
    case 'git-init': {
      const committed = await makeFirstCommit({ path: folder.rootPath, include: [] });
      return {
        rootPath: committed.rootPath,
        kind: 'folder',
        baseBranch: null,
        gitChoice: 'in-place',
        purpose: 'code',
      };
    }
    case 'scratch':
      return createScratchFolder({ parentPath: folder.parentPath, name: folder.name.trim() });
    default: {
      const unreachable: never = folder;
      return unreachable;
    }
  }
};
