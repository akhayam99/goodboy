import { queryProgramOf } from '../query-call/queryProgramOf';

type Params = {
  readonly command: string;
};

const OWN_TOOL_TOKENS: ReadonlySet<string> = new Set(
  [true, false].flatMap((isWindows) => Object.values(queryProgramOf({ isWindows }))),
);

export const ownToolTokenOf = ({ command }: Params): string | null => {
  const first = command.trim().split(/\s/, 1)[0] ?? '';
  return OWN_TOOL_TOKENS.has(first) ? first : null;
};
