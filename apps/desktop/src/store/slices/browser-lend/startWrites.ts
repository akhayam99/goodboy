import type { SessionId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import type { BrowserStart, CancelStartParams } from './types';

type Deps = Pick<SliceDeps, 'set'>;

type PutParams = {
  readonly sessionId: SessionId;
  readonly start: BrowserStart;
};

export const startWrites = ({ set }: Deps) => ({
  put: ({ sessionId, start }: PutParams): void =>
    set((state) => ({ browserStarts: { ...state.browserStarts, [sessionId]: start } })),
  drop: ({ sessionId, delegationId }: CancelStartParams): void =>
    set((state) =>
      state.browserStarts[sessionId]?.delegationId === delegationId
        ? {
            browserStarts: Object.fromEntries(
              Object.entries(state.browserStarts).filter(([key]) => key !== sessionId),
            ),
          }
        : state,
    ),
});
