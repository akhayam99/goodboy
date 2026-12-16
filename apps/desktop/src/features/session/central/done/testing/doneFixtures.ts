import {
  brandId,
  type IsoDateTime,
  type SessionEvent,
  type SessionEventId,
  type SessionEventPayload,
  type SessionId,
} from '@goodboy/types';

export const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });

type AtParams = {
  readonly day?: number;
  readonly hour: number;
  readonly minute?: number;
};

export const at = ({ day = 18, hour, minute = 0 }: AtParams): IsoDateTime =>
  brandId<IsoDateTime>({ value: new Date(2026, 9, day, hour, minute).toISOString() });

type EventParams = {
  readonly id: string;
  readonly kind: SessionEvent['kind'];
  readonly payload?: SessionEventPayload;
  readonly createdAt?: IsoDateTime;
};

export const eventOf = ({
  id,
  kind,
  payload = {},
  createdAt = at({ hour: 9, minute: 12 }),
}: EventParams): SessionEvent => ({
  id: brandId<SessionEventId>({ value: id }),
  sessionId: SESSION_ID,
  kind,
  payload,
  createdAt,
});
