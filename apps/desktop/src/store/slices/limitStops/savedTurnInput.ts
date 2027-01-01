import type { SendTurnInput } from '../turn/types';

type LeftOutKey =
  | 'attachments'
  | 'briefVersion'
  | 'captureMode'
  | 'deliveryId'
  | 'focusArtifactId'
  | 'force'
  | 'handoff'
  | 'isPermissionNo'
  | 'leadMovedContent'
  | 'leadResumeContent'
  | 'mountId'
  | 'onSettled'
  | 'onStarted'
  | 'onWritingUserText'
  | 'outboxIds'
  | 'permissionOnceAllows'
  | 'resolveCopyPath'
  | 'resolveThreadIds'
  | 'resolvedAsks'
  | 'retryOf'
  | 'rowOrigin'
  | 'runId'
  | 'sentVia'
  | 'storedAttachments'
  | 'titleSource'
  | 'userText';

export type SavedTurnInput = {
  readonly [Key in Exclude<keyof SendTurnInput, LeftOutKey>]: SendTurnInput[Key];
};
