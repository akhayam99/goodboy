import type { MeetingRecorderSnapshot } from '@goodboy/types';

export type HeardMark = Readonly<{
  meetingKey: string;
  elapsedMs: number | null;
}>;

type Params = {
  readonly held: HeardMark | null;
  readonly snapshot: MeetingRecorderSnapshot | null;
};

export const heardMarkOf = ({ held, snapshot }: Params): HeardMark | null => {
  if (snapshot === null || snapshot.meetingKey === null || snapshot.state === 'idle') {
    return null;
  }
  const { meetingKey } = snapshot;
  const kept = held !== null && held.meetingKey === meetingKey ? held : null;
  if (kept !== null && kept.elapsedMs !== null) {
    return kept;
  }
  if (!snapshot.hasHeardCall) {
    return kept ?? { meetingKey, elapsedMs: null };
  }
  return { meetingKey, elapsedMs: kept === null ? 0 : snapshot.elapsedMs };
};
