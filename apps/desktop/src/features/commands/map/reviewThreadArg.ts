import type { SessionId } from '@goodboy/types';

export type ReviewThreadArg = {
  readonly session: SessionId;
  readonly thread: string;
};
