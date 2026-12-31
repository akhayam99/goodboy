import { brandId, type ProviderRunId, type WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { askCodeOnce } from './askCodeOnce';
import { mailChatKeyOf } from './mailChatKeyOf';
import type { MailCodeCheck } from './mailChatTypes';
import { mailCodeFindingOf } from './mailCodeFindingOf';
import { mailCodeCheckPromptOf } from './mailCodeCheckPromptOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly rowHash: string;
  readonly turnId: string;
};

type SettleParams = { readonly next: MailCodeCheck };

const CHAT_TITLE = 'Check for a mail';
const NO_ANSWER = 'The agent gave no answer. Try again.';

export const checkMailInCode = async ({ workspaceId, rowHash, turnId }: Params): Promise<void> => {
  const { mailChats, settleMailTurn } = useAppStore.getState();
  const turn = mailChats[mailChatKeyOf({ workspaceId, rowHash })]?.find(({ id }) => id === turnId);
  const check = turn?.check ?? null;
  if (turn === undefined || check === null || check.status === 'running') {
    return;
  }
  const runId = brandId<ProviderRunId>({ value: crypto.randomUUID() });
  const running: MailCodeCheck = { ...check, status: 'running', runId, error: null };
  const isWanted = (): boolean =>
    useAppStore
      .getState()
      .mailChats[mailChatKeyOf({ workspaceId, rowHash })]?.some(
        (item) => item.id === turnId && item.check?.runId === runId,
      ) === true;
  const settle = ({ next }: SettleParams): void => {
    if (isWanted()) {
      settleMailTurn({ workspaceId, rowHash, turn: { ...turn, check: next } });
    }
  };
  settleMailTurn({ workspaceId, rowHash, turn: { ...turn, check: running } });
  try {
    const { found, readBy } = await askCodeOnce({
      workspaceId,
      runId,
      title: CHAT_TITLE,
      prompt: mailCodeCheckPromptOf({ question: turn.question, account: check.account }),
      findingOf: mailCodeFindingOf,
      isWanted,
    });
    settle({
      next:
        found === null
          ? { ...running, status: 'failed', runId: null, error: NO_ANSWER }
          : { ...running, status: 'done', runId: null, found, readBy },
    });
  } catch (error) {
    settle({ next: { ...running, status: 'failed', runId: null, error: formatError(error) } });
  }
};
