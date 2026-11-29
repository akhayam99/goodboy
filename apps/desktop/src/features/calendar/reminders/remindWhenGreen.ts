import type { MountId, SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { selectSessionById } from '../../../store/slices/sessions/selectSessionById';
import { pullRequestReminderIdOf } from './pullRequestReminderIdOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly prNumber: number;
  readonly numberLabel: string;
};

const NO_SESSION = 'This session is gone.';

export const remindWhenGreen = async ({
  state,
  sessionId,
  mountId,
  prNumber,
  numberLabel,
}: Params): Promise<'unchanged' | undefined> => {
  const session = selectSessionById(state, sessionId);
  if (session === null) {
    throw new Error(NO_SESSION);
  }
  const result = await state.addCaptureEntry({
    workspaceId: session.workspaceId,
    kind: 'reminder',
    text: `CI is green on ${numberLabel}`,
    trigger: 'ci_green',
    dueAt: null,
    target: { kind: 'pull_request', id: pullRequestReminderIdOf({ sessionId, mountId, prNumber }) },
    meeting: null,
    repoPath: null,
    isUndoable: false,
  });
  return result.isOk ? undefined : 'unchanged';
};
