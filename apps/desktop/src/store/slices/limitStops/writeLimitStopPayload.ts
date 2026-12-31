import type { SavedTurnInput } from './savedTurnInput';
import type { LimitStop } from './state';

type Params = {
  readonly stop: LimitStop;
};

export const LIMIT_STOP_PAYLOAD_VERSION = 1;

export const writeLimitStopPayload = ({ stop }: Params): string => {
  const {
    sessionId,
    agentId,
    content,
    ownText,
    confinedRole,
    origin,
    override,
    mountTarget,
    folderTarget,
  } = stop.input;
  const input: SavedTurnInput = {
    sessionId,
    agentId,
    content,
    ownText,
    confinedRole,
    origin,
    override,
    mountTarget,
    folderTarget,
    retry: stop.input.retry,
  };
  return JSON.stringify({
    v: LIMIT_STOP_PAYLOAD_VERSION,
    input,
  });
};
