import { brandId, type ProviderRunId, type WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { withinLimit } from '../../commands/answers/withinLimit';
import { askCodeOnce, type CodeRead } from '../../mail/work/askCodeOnce';
import { mailCheckProjectsOf } from '../../mail/work/mailCheckProjectsOf';
import { mailCodeCheckPromptOf } from '../../mail/work/mailCodeCheckPromptOf';
import type { MailReader } from '../../mail/work/mailWorkTypes';
import { NOT_TOLD } from '../../mail/work/NOT_TOLD';
import type { UsageSpend } from '../../mail/work/usageSpendOf';
import type { ChatRouting } from '../../conversation/chatRouting';
import { activeChatBackend } from '../../workspace-chat/activeChatBackend';
import { projectsReadOf } from './projectsReadOf';
import type { LookResult, LookSource } from './threadLookTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly question: string;
  readonly account: string;
  readonly routing: ChatRouting;
  readonly missed: LookSource;
  readonly limitMs: number;
  readonly isGone: () => boolean;
};

type CodeNeedRead = {
  readonly result: LookResult;
  readonly readBy: MailReader | null;
  readonly spend: UsageSpend | null;
  readonly isUnconfined: boolean;
  readonly isOutOfTime: boolean;
};

const CHAT_TITLE = 'Check for a thread';
const SOURCE = 'the code of the person, through an agent';
const FOUND = 'What it says about the code is a fact. Keep the files and lines it names.';

export const readCodeNeed = async ({
  workspaceId,
  question,
  account,
  routing,
  missed,
  limitMs,
  isGone,
}: Params): Promise<CodeNeedRead> => {
  const runId = brandId<ProviderRunId>({ value: crypto.randomUUID() });
  const isStarted = mailCheckProjectsOf({ workspaceId }).length > 0;
  let isOver = !isStarted;
  let isOutOfTime = false;
  const end = (): void => {
    if (isOver) {
      return;
    }
    isOver = true;
    void activeChatBackend.cancelTurn({ runId }).catch((error: unknown) => {
      console.warn(`thread code read cancel failed: ${formatError(error)}`);
    });
  };
  const stopWatching = useAppStore.subscribe(() => {
    if (isGone()) {
      end();
    }
  });
  const read = async (): Promise<CodeRead | null> => {
    try {
      if (isOver) {
        return null;
      }
      const inTime: Array<CodeRead> = [];
      await withinLimit({
        read: askCodeOnce({
          workspaceId,
          runId,
          title: CHAT_TITLE,
          prompt: mailCodeCheckPromptOf({ question, account, from: 'thread' }),
          isWanted: () => !isOver && !isGone(),
          routing,
          isConfinedOnly: true,
        }).then((code) => inTime.push(code)),
        limitMs,
      });
      if (inTime.length === 0) {
        isOutOfTime = !isOver;
        end();
      }
      return inTime[0] ?? null;
    } catch {
      end();
      return null;
    } finally {
      isOver = true;
      stopWatching();
    }
  };
  const code = await read();
  const isUnconfined = code?.isUnconfined === true;
  if (code === null || code.found === null) {
    return {
      result: {
        source: SOURCE,
        text: '',
        note: null,
        sources: [missed],
        isMeeting: false,
      },
      readBy: null,
      spend: isUnconfined ? null : (code?.spend ?? (isStarted ? NOT_TOLD : null)),
      isUnconfined,
      isOutOfTime,
    };
  }
  const names = projectsReadOf({ workspaceId, paths: code.paths });
  return {
    result: {
      source: SOURCE,
      text: code.found,
      note: FOUND,
      sources: (names.length === 0 ? [missed.label] : names).map((label) => ({
        key: `code:${label}`,
        label,
        read: 'whole',
        place: null,
        replaces: [],
      })),
      isMeeting: false,
    },
    readBy: code.readBy,
    spend: code.spend,
    isUnconfined,
    isOutOfTime,
  };
};
