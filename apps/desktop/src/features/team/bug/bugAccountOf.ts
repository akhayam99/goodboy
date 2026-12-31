import type { ProviderId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { mailReaderOf } from '../../mail/work/mailReaderOf';
import type { MailReader } from '../../mail/work/mailWorkTypes';
import { readMailAnswer } from '../../mail/work/readMailAnswer';
import { sumSpendOf } from '../../mail/work/sumSpendOf';
import type { UsageSpend } from '../../mail/work/usageSpendOf';
import { handleTableOf } from '../../voice/tools/handleTableOf';
import { TEAM_TALK } from '../rows/TEAM_TALK';
import { cancelThreadRead } from '../work/cancelThreadRead';
import { isThreadPublic } from '../work/isThreadPublic';
import { linkedThreadsOf } from '../work/linkedThreadsOf';
import { lookBlocksOf } from '../work/lookBlocksOf';
import { missedSourceOf } from '../work/missedSourceOf';
import { NO_THREAD_READER } from '../work/NO_THREAD_READER';
import { readThreadNeed } from '../work/readThreadNeed';
import type { TeamChatTurn, TeamThreadText } from '../work/teamChatTypes';
import { THREAD_LOOK_LIMITS } from '../work/THREAD_LOOK_LIMITS';
import type { LookResult, LookSource } from '../work/threadLookTypes';
import { threadOfferOf } from '../work/threadOfferOf';
import { threadQuoteOf } from '../work/threadQuoteOf';
import { threadSourceOf } from '../work/threadSourceOf';
import { withLookSources } from '../work/withLookSources';
import type { BugAccount } from './bugLookTypes';
import { bugSaidOf } from './bugSaidOf';
import { bugTellPromptOf } from './bugTellPromptOf';

type Progress = Partial<Pick<TeamChatTurn, 'runId' | 'reading' | 'sources'>>;

type ProgressParams = { readonly change: Progress };

type Params = TeamThreadText & {
  readonly onProgress: (params: ProgressParams) => void;
  readonly isGone: () => boolean;
};

type Kept = Pick<TeamChatTurn, 'sources' | 'readers' | 'spend' | 'isAtLimit'>;

type AccountRead =
  | {
      readonly isOk: true;
      readonly account: BugAccount;
      readonly isClosed: boolean;
      readonly kept: Kept;
    }
  | { readonly isOk: false; readonly message: string; readonly kept: Kept };

const { rounds, reads, lookMs, answerMs } = THREAD_LOOK_LIMITS;
const WRITING = 'Writing down what goes wrong';

export const bugAccountOf = async ({
  workspaceId,
  thread,
  messages,
  words,
  onProgress,
  isGone,
}: Params): Promise<AccountRead> => {
  const { channelId } = thread;
  const quote = threadQuoteOf({ messages, words, isTalk: thread.threadTs === TEAM_TALK });
  const handles = handleTableOf();
  const linked = linkedThreadsOf({ workspaceId, thread, messages, handles });
  const labels = new Map<string, string>();
  const done = new Set<string>();
  const failed = new Set<ProviderId>();
  const readers = new Map<ProviderId, MailReader>();
  const spends: Array<UsageSpend> = [];
  const results: Array<LookResult> = [];
  let sources: ReadonlyArray<LookSource> = [threadSourceOf({ cover: quote.cover })];
  const channel = useAppStore
    .getState()
    .teamFeeds[workspaceId]?.channels.find((one) => one.channelId === channelId);
  let isClosed = channel?.kind !== 'public';
  let isConfirmed = false;
  let isAtLimit = false;
  let isEnough = false;
  let readsLeft: number = reads;
  const endsAt = Date.now() + lookMs;
  const looksUntil = endsAt - answerMs;

  const isTimeUp = (): boolean => Date.now() >= looksUntil;
  const keptOf = (): Kept => ({
    sources,
    readers: [...readers.values()],
    spend: sumSpendOf({ spends }),
    isAtLimit,
  });
  const closeUnlessPublic = async (): Promise<void> => {
    if (!isClosed && !isConfirmed) {
      isConfirmed = await isThreadPublic({ workspaceId, channelId });
      isClosed = !isConfirmed;
    }
  };

  onProgress({ change: { sources } });
  for (let round = 1; round <= rounds; round += 1) {
    const offer = {
      ...threadOfferOf({ workspaceId, channelId, isClosed, meetingReaders: [] }),
      projects: [],
    };
    const isLast = round === rounds || isAtLimit || isEnough;
    const skipped = [...failed];
    const seen = new Set<ProviderId>();
    let hasRunOver = false;
    const read = await readMailAnswer({
      workspaceId,
      systemPrompt: bugTellPromptOf({ offer, isLast }),
      userMessage: [
        `Trackers of the person: ${JSON.stringify(offer.trackers)}`,
        `Threads linked in the messages: ${JSON.stringify(linked)}`,
        quote.text,
        ...lookBlocksOf({ results }),
      ].join('\n\n'),
      skipped: mailReaderOf({ workspaceId, skipped }) === null ? [] : skipped,
      onReader: ({ providerId }) => seen.add(providerId),
      onRun: ({ runId }) => onProgress({ change: { runId } }),
      onSpend: ({ spend }) => spends.push(spend),
      limit: {
        endsAt: isLast ? Math.max(endsAt, Date.now() + answerMs) : looksUntil,
        onTimeUp: ({ runId }) => {
          hasRunOver = true;
          void cancelThreadRead({ runId });
        },
      },
      shouldStop: isGone,
      parse: ({ answer }) => bugSaidOf({ answer, offer, handles, done, isLast }),
    });
    const answeredBy = read.isOk ? read.readBy.providerId : null;
    [...seen]
      .filter((providerId) => providerId !== answeredBy)
      .forEach((providerId) => failed.add(providerId));
    if (!read.isOk) {
      if (isGone() || isLast || !(hasRunOver || isTimeUp())) {
        return { isOk: false, message: read.message, kept: keptOf() };
      }
      isAtLimit = true;
      onProgress({ change: { runId: null, reading: WRITING } });
      continue;
    }
    const { account, needs } = read.value;
    readers.set(read.readBy.providerId, read.readBy);
    if (account !== null && needs.length === 0) {
      await closeUnlessPublic();
      return { isOk: true, account, isClosed, kept: keptOf() };
    }
    const before = done.size;
    for (const need of needs) {
      if (readsLeft === 0 || isTimeUp()) {
        isAtLimit = true;
        break;
      }
      done.add(JSON.stringify(need));
      const context = { workspaceId, channelId, handles, labels };
      if (need.from === 'tasks' || need.from === 'task') {
        await closeUnlessPublic();
      }
      if (isGone()) {
        break;
      }
      const { label } = missedSourceOf({ need, offer, context });
      onProgress({ change: { runId: null, reading: `Reading ${label}` } });
      readsLeft -= 1;
      const result = await readThreadNeed({ need, offer, context: { ...context, isClosed } });
      results.push(result);
      sources = withLookSources({ sources, added: result.sources });
      onProgress({ change: { sources } });
    }
    isEnough = done.size === before;
    onProgress({ change: { runId: null, reading: WRITING } });
  }
  return { isOk: false, message: NO_THREAD_READER, kept: keptOf() };
};
