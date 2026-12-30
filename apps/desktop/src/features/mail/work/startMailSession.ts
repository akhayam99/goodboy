import type { MailMessage, ProjectId, SessionId, WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { discardUncreatedSession } from '../../../store/slices/sessions/discardUncreatedSession';
import { MAIL_PRIVATE_LINE } from './MAIL_PRIVATE_LINE';
import { mailSessionPromptOf } from './mailSessionPromptOf';
import { mailThreadReadableOf } from './mailThreadReadableOf';
import type { MailWorkResult } from './mailWorkTypes';
import { maskMailSecrets } from '../../../shared/utils/maskSecrets/maskMailSecrets';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly projectId: ProjectId | null;
  readonly goal: string;
  readonly mails: ReadonlyArray<MailMessage>;
  readonly isQuoted: boolean;
};

const EMPTY_GOAL = 'Write what the session should do.';
const START_LEVEL = 2;

export const startMailSession = async ({
  workspaceId,
  projectId,
  goal,
  mails,
  isQuoted,
}: Params): Promise<MailWorkResult<{ readonly sessionId: SessionId }>> => {
  const readable = mailThreadReadableOf({ mails });
  if (readable.length === 0) {
    return { isOk: false, message: MAIL_PRIVATE_LINE };
  }
  const line = maskMailSecrets({ text: goal.trim() });
  if (line === '') {
    return { isOk: false, message: EMPTY_GOAL };
  }
  const store = useAppStore.getState();
  let sessionId: SessionId | null = null;
  try {
    const { session } = await store.createSession({
      workspaceId,
      goal: line,
      autoRun: false,
      ...(projectId !== null && { projectId }),
    });
    sessionId = session.id;
    await store.changeAutoLevel({ workspaceId, sessionId: session.id, level: START_LEVEL });
    const prompt = mailSessionPromptOf({ goal: line, mails: readable, isQuoted });
    await store.spawnAgent(session.id, {
      kindOverride: 'auto',
      initialPrompt: prompt,
      humanPrompt: line,
      focus: 'agent',
    });
    return { isOk: true, sessionId: session.id };
  } catch (error) {
    if (sessionId !== null) {
      await discardUncreatedSession({ set: useAppStore.setState, sessionId });
    }
    return { isOk: false, message: formatError(error) };
  }
};
