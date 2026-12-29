import type { MailMessage, WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { mailAnswerOf } from './mailAnswerOf';
import { mailChatKeyOf } from './mailChatKeyOf';
import type { MailChatTurn } from './mailChatTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly rowHash: string;
  readonly mails: ReadonlyArray<MailMessage>;
  readonly question: string;
};

export const askAboutMail = async ({
  workspaceId,
  rowHash,
  mails,
  question,
}: Params): Promise<MailChatTurn | null> => {
  const { mailChats, beginMailTurn, settleMailTurn } = useAppStore.getState();
  const asked = question.trim();
  const turns = (mailChats[mailChatKeyOf({ workspaceId, rowHash })] ?? []).filter(
    ({ status }) => status === 'done',
  );
  const turn: MailChatTurn = {
    id: crypto.randomUUID(),
    accountIds: [...new Set(mails.map(({ accountId }) => accountId))],
    question: asked,
    status: 'running',
    runId: null,
    answer: null,
    readBy: null,
    error: null,
    isReplyAsked: false,
    check: null,
  };
  if (asked === '' || !beginMailTurn({ workspaceId, rowHash, turn })) {
    return null;
  }
  const isGone = (): boolean =>
    !(useAppStore.getState().mailChats[mailChatKeyOf({ workspaceId, rowHash })] ?? []).some(
      ({ id }) => id === turn.id,
    );
  let settled: MailChatTurn;
  try {
    const said = await mailAnswerOf({
      workspaceId,
      mails,
      turns,
      question: asked,
      shouldStop: isGone,
      onRun: ({ runId }) => {
        settleMailTurn({ workspaceId, rowHash, turn: { ...turn, runId } });
      },
    });
    settled = said.isOk
      ? {
          ...turn,
          status: 'done',
          answer: said.answer,
          readBy: said.readBy,
          isReplyAsked: said.isReplyAsked,
          check: said.check,
        }
      : { ...turn, status: 'failed', error: said.message };
  } catch (error) {
    settled = { ...turn, status: 'failed', error: formatError(error) };
  }
  return settleMailTurn({ workspaceId, rowHash, turn: settled }) ? settled : null;
};
