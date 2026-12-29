import { queryProgramOf } from '../query-call/queryProgramOf';
import { programNamesOf } from './programNamesOf';

type Params = {
  readonly command: string;
  readonly isWindows: boolean;
};

const TOKENS: ReadonlySet<string> = new Set(Object.values(queryProgramOf({ isWindows: false })));

const WINDOWS_NAME = queryProgramOf({ isWindows: true }).bare;

export const ownToolTokenOf = ({ command, isWindows }: Params): string | null => {
  const first = command.trim().split(/\s/, 1)[0] ?? '';
  if (TOKENS.has(first)) {
    return first;
  }
  return isWindows && programNamesOf({ word: first }).includes(WINDOWS_NAME) ? first : null;
};
