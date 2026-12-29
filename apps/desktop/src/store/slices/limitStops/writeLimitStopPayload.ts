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
    retry,
  } = stop.input;
  return JSON.stringify({
    v: LIMIT_STOP_PAYLOAD_VERSION,
    input: {
      sessionId,
      agentId,
      content,
      ownText,
      confinedRole,
      origin,
      override,
      mountTarget,
      retry,
    },
    autoChild: stop.autoChild ?? null,
  });
};
