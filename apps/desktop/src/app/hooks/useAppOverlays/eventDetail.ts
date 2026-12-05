import type { PlanId, SessionId } from '@goodboy/types';

type EventValueParams = {
  readonly event: Event;
  readonly key: string;
};

export const eventValue = ({ event, key }: EventValueParams): unknown => {
  if (!(event instanceof CustomEvent)) {
    return undefined;
  }
  const detail: unknown = event.detail;
  if (typeof detail !== 'object' || detail === null) {
    return undefined;
  }
  return Reflect.get(detail, key);
};

const isSessionId = (value: unknown): value is SessionId => typeof value === 'string';

export const isPlanId = (value: unknown): value is PlanId => typeof value === 'string';

export const eventSessionId = (event: Event): SessionId | null => {
  const sessionId = eventValue({ event, key: 'sessionId' });
  return isSessionId(sessionId) && sessionId !== '' ? sessionId : null;
};
