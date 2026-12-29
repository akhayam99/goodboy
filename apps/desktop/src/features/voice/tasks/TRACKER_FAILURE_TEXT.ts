import type { TrackerFailure } from './types';

export const TRACKER_FAILURE_TEXT: Readonly<Record<TrackerFailure, string>> = {
  'not-found': 'the place it reads is gone',
  unauthorized: 'the connection was refused, it may need a new sign-in',
  forbidden: 'this connection may not read it',
  'rate-limited': 'it asked to wait before more reads',
  unreachable: "it didn't answer in time",
  'no-person': "it doesn't know which account is theirs",
  'no-place': 'nothing of it is set for this workspace',
};
