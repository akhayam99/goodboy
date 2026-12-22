import type { SliceDeps } from '../../slice-types';
import type { LendTabParams } from './types';
import { withoutLend } from './withLend';

export const dismissLend = ({ set }: SliceDeps) => {
  return ({ tabId, sessionId }: LendTabParams): void => {
    set((state) => {
      if (state.browserLends[sessionId]?.[tabId]?.state !== 'ended') {
        return state;
      }
      return { browserLends: withoutLend({ lends: state.browserLends, sessionId, tabId }) };
    });
  };
};
