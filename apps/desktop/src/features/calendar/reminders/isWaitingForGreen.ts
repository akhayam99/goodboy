import type { MountId, ReminderEntry, SessionId } from '@goodboy/types';
import { pullRequestReminderIdOf } from './pullRequestReminderIdOf';

type Params = {
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly prNumber: number;
};

export const isWaitingForGreen = ({ entries, sessionId, mountId, prNumber }: Params): boolean => {
  const id = pullRequestReminderIdOf({ sessionId, mountId, prNumber });
  return entries.some(
    (entry) =>
      entry.trigger === 'ci_green' &&
      entry.doneAt === null &&
      entry.target?.kind === 'pull_request' &&
      entry.target.id === id,
  );
};
