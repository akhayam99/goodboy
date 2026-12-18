import type { VoiceTurnEntry } from '../../store/slices/voice/state';

type Params = {
  readonly ids: ReadonlyArray<string>;
  readonly turns: Readonly<Record<string, VoiceTurnEntry>>;
  readonly workspaceId: string | null;
  readonly query: string;
  readonly language: string | null;
};

type TurnParams = {
  readonly turn: VoiceTurnEntry;
  readonly needle: string;
  readonly language: string | null;
};

const isEarlierMatch = ({ turn, needle, language }: TurnParams): boolean => {
  if (turn.origin !== 'user') {
    return false;
  }
  if (language !== null && !turn.languages.includes(language)) {
    return false;
  }
  if (needle === '') {
    return true;
  }
  return turn.said.toLowerCase().includes(needle) || turn.outcome.toLowerCase().includes(needle);
};

export const earlierIdsOf = ({
  ids,
  turns,
  workspaceId,
  query,
  language,
}: Params): ReadonlyArray<string> => {
  const needle = query.trim().toLowerCase();
  const own: Array<string> = [];
  const before: Array<string> = [];
  for (const id of ids) {
    const turn = turns[id];
    if (turn === undefined || !isEarlierMatch({ turn, needle, language })) {
      continue;
    }
    if (turn.workspaceId === null) {
      before.push(id);
      continue;
    }
    if (turn.workspaceId === workspaceId) {
      own.push(id);
    }
  }
  return [...own, ...before];
};
