import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: Pick<AppStore, 'voiceTurnIds' | 'voiceTurns'>;
  readonly exceptId: string | null;
};

export const recentLanguagesOf = ({ state, exceptId }: Params): ReadonlyArray<string> =>
  state.voiceTurnIds.flatMap((id) =>
    id === exceptId ? [] : (state.voiceTurns[id]?.languages.slice(0, 1) ?? []),
  );
