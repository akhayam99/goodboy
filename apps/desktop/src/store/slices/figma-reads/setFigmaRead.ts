import type { SessionId } from '@goodboy/types';
import type { FigmaRead } from './state';
import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly sessionId: SessionId;
  readonly read: FigmaRead;
};

export const setFigmaRead = ({ set, sessionId, read }: Params): void => {
  set((state) => ({ figmaReads: { ...state.figmaReads, [sessionId]: read } }));
};
