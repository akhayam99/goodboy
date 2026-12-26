import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import type { StartMailCheckParams } from '../../../store/slices/mail/types';
import type { MailWorkResult } from './mailWorkTypes';

export const startMailCheck = ({
  workspaceId,
  rowHash,
  projectId,
  question,
}: StartMailCheckParams): Promise<MailWorkResult<{ readonly sessionId: SessionId }>> =>
  useAppStore.getState().startMailCheck({ workspaceId, rowHash, projectId, question });
