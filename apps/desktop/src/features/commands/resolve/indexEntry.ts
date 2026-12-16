import type { SessionId } from '@goodboy/types';
import type { ResolvedValue } from '../resolvedArgs';

export type IndexEntry = {
  readonly value: ResolvedValue;
  readonly label: string;
  readonly secondary: ReadonlyArray<string>;
  readonly detail: string | null;
  readonly sessionId: SessionId | null;
  readonly projectId: string | null;
  readonly activityAt: number;
  readonly isLive?: boolean;
  readonly isCurrent?: boolean;
  readonly rank?: number;
};
