import type { SessionExternalTask } from '@goodboy/types';
import { linkedTaskLineOf } from '../../../integrations/linkedTaskLineOf';
import type { TranscriptInsertion } from '../../../../shared/types/transcriptInsertion';

type Params = {
  readonly task: SessionExternalTask;
};

export const leadTaskInsertionOf = ({ task }: Params): TranscriptInsertion => ({
  key: `lead-task-opening-${task.externalId}`,
  beforeMs: 0,
  node: linkedTaskLineOf({ task }),
});
