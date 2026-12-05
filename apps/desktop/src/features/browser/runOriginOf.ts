import type { SessionId } from '@goodboy/types';
import type { TerminalRun } from '../../store/slices/terminal/state';
import { originOf } from './originOf';

type Params = {
  readonly runs: Readonly<Record<string, TerminalRun>>;
  readonly sessionId: SessionId;
  readonly address: string;
};

export const runOriginOf = ({ runs, sessionId, address }: Params): TerminalRun | null => {
  const origin = originOf({ url: address });
  if (origin === null) {
    return null;
  }
  return (
    Object.values(runs).find(
      (run) =>
        run.sessionId === sessionId &&
        run.phase === 'opened' &&
        run.url !== null &&
        originOf({ url: run.url }) === origin,
    ) ?? null
  );
};
