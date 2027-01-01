import type { FirstCommitEntry } from '@goodboy/types';
import { fileCountLabel } from './fileCountLabel';
import { isWindows } from '../../../shared/platform/isWindows';

type Params = {
  readonly entry: FirstCommitEntry;
  readonly isGoing: boolean;
};

export type PlanEntryCopy = {
  readonly label: string;
  readonly note: string;
};

const ROOT_KEY = '.';

type EntryParams = {
  readonly entry: FirstCommitEntry;
};

const withMore = ({ entry }: EntryParams): string => {
  const shown = entry.sample.join(', ');
  const more = entry.files - entry.sample.length;
  return more > 0 ? `${shown} and ${more} more` : shown;
};

const labelOf = ({ entry }: EntryParams): string => {
  if (entry.kind === 'secret' || (entry.kind === 'included' && entry.key === ROOT_KEY)) {
    return withMore({ entry });
  }
  return entry.key;
};

const noteOf = ({ entry, isGoing }: Params): string => {
  const files = fileCountLabel({ count: entry.files });
  switch (entry.kind) {
    case 'included':
      if (!isGoing) {
        return `${files}, left out`;
      }
      return entry.isChanged ? `${files}, changed` : files;
    case 'dependencies':
    case 'output':
      return isGoing ? files : `${files}, left out`;
    case 'secret':
      if (!entry.canToggle) {
        return 'looks like secrets, always left out';
      }
      return isGoing ? `${files}, may hold a secret` : 'may hold a secret, left out';
    case 'system':
      return isWindows() ? 'System files, left out' : 'Finder files, left out';
    case 'goodboy':
      return "Goodboy's own files, left out";
    case 'repository':
      return 'its own repository, left out';
    default: {
      const exhaustive: never = entry.kind;
      return exhaustive;
    }
  }
};

export const planEntryCopy = ({ entry, isGoing }: Params): PlanEntryCopy => ({
  label: labelOf({ entry }),
  note: noteOf({ entry, isGoing }),
});
