import type { UserPayload } from '@goodboy/core/auto';

export type PullRequestEnd = Readonly<{
  state: NonNullable<UserPayload['endedAs']>;
  number: number;
}>;
