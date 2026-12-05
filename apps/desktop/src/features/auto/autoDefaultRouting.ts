import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import { selectResolvedSettings } from '../../store/slices/overrides/selectResolvedSettings';
import { scopedKindRouting } from '../../store/slices/agents/scopedKindRouting';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export const autoDefaultRouting = ({ state, sessionId }: Params) =>
  scopedKindRouting({
    state,
    settings: selectResolvedSettings({ state, sessionId }),
    kind: 'auto',
  });
