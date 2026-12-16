import { CONFIRM_IDLE_MS } from './confirmIdleMs';

type Params = {
  readonly askedAt: number;
  readonly now: number;
};

export const isConfirmExpired = ({ askedAt, now }: Params): boolean =>
  now - askedAt >= CONFIRM_IDLE_MS;
