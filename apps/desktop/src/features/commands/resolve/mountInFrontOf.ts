import type { MountId, SessionId } from '@goodboy/types';
import { selectActiveMountId } from '../../../store/slices/project-mounts/selectors';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export const mountInFrontOf = ({ state, sessionId }: Params): MountId | null =>
  selectActiveMountId({ state, sessionId }) ?? state.sessionActiveMount[sessionId] ?? null;
