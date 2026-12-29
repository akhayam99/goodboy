import type { CodeFolderSearch } from '@goodboy/types';
import { joinWords } from '../../utils/joinWords';
import { tildePath } from './tildePath';
import { computerWord } from '../../platform/computerWord';

const FOLDERS_LOOKED_AT = 200;

type Params = {
  readonly search: CodeFolderSearch;
  readonly home: string | null;
};

export const lookedInLineOf = ({ search, home }: Params): string => {
  const places = joinWords({ words: search.lookedIn.map((path) => tildePath({ path, home })) });
  const read = `Read from ${places}. Nothing leaves this ${computerWord()}.`;
  switch (search.cut) {
    case null:
      return read;
    case 'folders':
      return `${read} Looked at the first ${FOLDERS_LOOKED_AT} folders.`;
    case 'time':
      return `${read} Some folders took too long, so they aren't here.`;
    default: {
      const unreachable: never = search.cut;
      return unreachable;
    }
  }
};
