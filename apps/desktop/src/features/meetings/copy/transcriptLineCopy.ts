import { NAMES } from '../../../shared/utils/names';

export const TRANSCRIPT_LINE_COPY = {
  removeLabel: NAMES.removeLine,
  removeRunLabel: 'Remove these lines',
  removedLine: 'Line removed',
  failureTitle: "Couldn't remove the line",
  undoConflictLine: 'Nothing changed. The transcript changed since, so the line stays out.',
} as const;
