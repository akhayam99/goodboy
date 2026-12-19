import type { VoiceTurnEntry } from '../../store/slices/voice/state';

type Params = {
  readonly ids: ReadonlyArray<string>;
  readonly turns: Readonly<Record<string, VoiceTurnEntry>>;
  readonly workspaceId: string | null;
};

export const earlierLanguagesOf = ({ ids, turns, workspaceId }: Params): ReadonlyArray<string> => {
  const codes = new Set<string>();
  for (const id of ids) {
    const turn = turns[id];
    if (turn === undefined || (turn.workspaceId !== null && turn.workspaceId !== workspaceId)) {
      continue;
    }
    for (const code of turn.languages) {
      codes.add(code);
    }
  }
  return [...codes].sort();
};
