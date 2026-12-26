import type { SessionId } from '@goodboy/types';
import type { SetFn } from '../../slice-types';

type Params = {
  readonly set: SetFn;
  readonly rowHash: string;
  readonly sessionId: SessionId;
  readonly finding: string | null;
};

export const settleMailCheck = ({ set, rowHash, sessionId, finding }: Params): void => {
  set((state) => {
    const current = state.mailChecks[rowHash];
    if (current === undefined || current.sessionId !== sessionId || current.status !== 'running') {
      return {};
    }
    return {
      mailChecks: {
        ...state.mailChecks,
        [rowHash]: { ...current, status: finding === null ? 'failed' : 'done', finding },
      },
    };
  });
};
