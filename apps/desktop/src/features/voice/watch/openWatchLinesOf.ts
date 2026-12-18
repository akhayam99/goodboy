import type { AppStore } from '../../../store/store';
import { voiceWorkspaceOf } from '../voiceWorkspaceOf';
import { openWatchIdsOf } from './openWatchIdsOf';
import { thenTextOf } from './thenTextOf';
import { waitsForTextOf } from './waitsForTextOf';

type Params = {
  readonly state: AppStore;
};

export const openWatchLinesOf = ({ state }: Params): ReadonlyArray<string> =>
  openWatchIdsOf({ state, workspaceId: voiceWorkspaceOf({ state }) }).flatMap((id) => {
    const watch = state.voiceWatches[id];
    return watch === undefined
      ? []
      : [
          `${waitsForTextOf({ condition: watch.condition })}. Then: ${thenTextOf({ thenStep: watch.thenStep }).toLowerCase()}`,
        ];
  });
