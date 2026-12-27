import type { CodeFolderSearch, FoundCodeFolder } from '@goodboy/types';
import { nameFromFolder } from '../../utils/nameFromFolder';
import { joinWords } from '../../utils/joinWords';
import type { CodeChoice } from './codeChoice';
import { tildePath } from './tildePath';

const NAMES_SHOWN = 3;

type Params = {
  readonly search: CodeFolderSearch;
  readonly home: string | null;
  readonly takenPaths: ReadonlySet<string>;
};

type DetailParams = {
  readonly folder: FoundCodeFolder;
  readonly home: string | null;
};

const choiceDetailOf = ({ folder, home }: DetailParams): string => {
  const place = tildePath({ path: folder.path, home });
  const [only] = folder.repositories;
  if (folder.repositories.length === 1 && only !== undefined) {
    return only.path === folder.path ? place : `${only.name}, in ${place}`;
  }
  return folder.repositories.length > NAMES_SHOWN
    ? `${folder.repositories.length} repositories, in ${place}`
    : joinWords({ words: folder.repositories.map((repository) => repository.name) });
};

export const codeChoicesOf = ({ search, home, takenPaths }: Params): ReadonlyArray<CodeChoice> =>
  search.folders
    .map((folder) => ({
      ...folder,
      repositories: folder.repositories.filter((repository) => !takenPaths.has(repository.path)),
    }))
    .filter((folder) => folder.repositories.length > 0)
    .map((folder) => ({
      path: folder.path,
      name: nameFromFolder({ path: folder.path }),
      detail: choiceDetailOf({ folder, home }),
      lastUsedAt: folder.lastUsedAt,
      repositories: folder.repositories,
    }));
