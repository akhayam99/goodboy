import type { AppState } from '../../store/types';
import { isDockHostKind } from '../../store/slices/navigation/isDockHostKind';

type Params = {
  readonly state: Pick<AppState, 'drawerGrid' | 'currentSessionId' | 'appStudio'>;
};

const NONE: ReadonlyArray<string> = [];

export const stagedKeysShownOf = ({ state }: Params): ReadonlyArray<string> =>
  state.currentSessionId === null || isDockHostKind({ kind: state.appStudio?.kind ?? null })
    ? NONE
    : (state.drawerGrid?.stage?.keys ?? NONE);
