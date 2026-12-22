import type { ResultPublish } from '@goodboy/core/auto';
import { isPushInterrupted } from '@goodboy/core/auto/publish';
import { PUSH_LIVE_WINDOW_MS } from './PUSH_LIVE_WINDOW_MS';

export type IsPushLiveParams = Readonly<{
  record: ResultPublish;
  nowMs: number;
  launchStartMs: number | null;
}>;

export const isPushLive = ({ record, nowMs, launchStartMs }: IsPushLiveParams): boolean =>
  record.startedAt !== null &&
  nowMs - record.startedAt < PUSH_LIVE_WINDOW_MS &&
  !isPushInterrupted({ publish: record, launchStartMs });
