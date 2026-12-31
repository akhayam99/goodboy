import { brandId, type ProviderRunId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import type { TeamThreadParams } from '../../../store/slices/team/types';
import { askCodeOnce } from '../../mail/work/askCodeOnce';
import type { MailCodeCheck } from '../../mail/work/mailChatTypes';
import { mailCodeCheckPromptOf } from '../../mail/work/mailCodeCheckPromptOf';
import { mailCodeFindingOf } from '../../mail/work/mailCodeFindingOf';
import { NOT_TOLD } from '../../mail/work/NOT_TOLD';
import { sumSpendOf } from '../../mail/work/sumSpendOf';
import type { UsageSpend } from '../../mail/work/usageSpendOf';

type Params = TeamThreadParams & {
  readonly turnId: string;
};

type SettleParams = {
  readonly next: MailCodeCheck;
  readonly spend: UsageSpend;
};

const CHAT_TITLE = 'Check for a thread';
const NO_ANSWER = 'The agent gave no answer. Try again.';

export const checkThreadInCode = async ({ turnId, ...chat }: Params): Promise<void> => {
  const { workspaceId } = chat;
  const key = teamThreadKeyOf(chat);
  const { teamChats, settleTeamTurn } = useAppStore.getState();
  const turn = teamChats[key]?.find(({ id }) => id === turnId);
  const check = turn?.check ?? null;
  if (turn === undefined || check === null || check.status === 'running') {
    return;
  }
  const runId = brandId<ProviderRunId>({ value: crypto.randomUUID() });
  const running: MailCodeCheck = { ...check, status: 'running', runId, error: null };
  const isWanted = (): boolean =>
    useAppStore
      .getState()
      .teamChats[key]?.some((item) => item.id === turnId && item.check?.runId === runId) === true;
  const settle = ({ next, spend }: SettleParams): void => {
    if (isWanted()) {
      settleTeamTurn({
        ...chat,
        turn: { ...turn, check: next, spend: sumSpendOf({ spends: [turn.spend, spend] }) },
      });
    }
  };
  settleTeamTurn({ ...chat, turn: { ...turn, check: running } });
  try {
    const { found, readBy, spend } = await askCodeOnce({
      workspaceId,
      runId,
      title: CHAT_TITLE,
      prompt: mailCodeCheckPromptOf({
        question: turn.question,
        account: check.account,
        from: 'thread',
      }),
      findingOf: mailCodeFindingOf,
      isWanted,
    });
    settle({
      spend,
      next:
        found === null
          ? { ...running, status: 'failed', runId: null, error: NO_ANSWER }
          : { ...running, status: 'done', runId: null, found, readBy },
    });
  } catch (error) {
    settle({
      spend: NOT_TOLD,
      next: { ...running, status: 'failed', runId: null, error: formatError(error) },
    });
  }
};
