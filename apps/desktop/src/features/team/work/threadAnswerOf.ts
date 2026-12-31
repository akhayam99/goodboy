import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { mailChatLinesOf } from '../../mail/work/mailChatLinesOf';
import type { MailCodeCheck } from '../../mail/work/mailChatTypes';
import { mailCheckOfferOf } from '../../mail/work/mailCheckOfferOf';
import { mailFactLineOf } from '../../mail/work/mailFactLineOf';
import { mailReaderOf } from '../../mail/work/mailReaderOf';
import type { MailReader } from '../../mail/work/mailWorkTypes';
import { readMailAnswer } from '../../mail/work/readMailAnswer';
import { sumSpendOf } from '../../mail/work/sumSpendOf';
import type { UsageSpend } from '../../mail/work/usageSpendOf';
import { mailCheckProjectsOf } from '../../mail/work/mailCheckProjectsOf';
import { handleTableOf } from '../../voice/tools/handleTableOf';
import { confinedRoutingOf } from '../../workspace-chat/confinedRoutingOf';
import { TEAM_TALK } from '../rows/TEAM_TALK';
import { cancelThreadRead } from './cancelThreadRead';
import { HERE_KEY } from './HERE_KEY';
import { isThreadPublic } from './isThreadPublic';
import { linkedThreadsOf } from './linkedThreadsOf';
import { lookBlocksOf } from './lookBlocksOf';
import { meetingReadersOf } from './meetingReadersOf';
import { missedSourceOf } from './missedSourceOf';
import { NO_THREAD_READER } from './NO_THREAD_READER';
import { readCodeNeed } from './readCodeNeed';
import { readThreadNeed } from './readThreadNeed';
import type { TeamChatTurn, TeamThreadText } from './teamChatTypes';
import { THREAD_LOOK_LIMITS } from './THREAD_LOOK_LIMITS';
import type { LookResult, LookSource } from './threadLookTypes';
import { threadOfferOf } from './threadOfferOf';
import { threadPersonLineOf } from './threadPersonLineOf';
import { threadQuoteOf } from './threadQuoteOf';
import { threadSaidOf } from './threadSaidOf';
import { threadSystemPromptOf } from './threadSystemPromptOf';
import { withLookSources } from './withLookSources';
import { withoutMeetings } from './withoutMeetings';

export type LookProgress = Partial<Pick<TeamChatTurn, 'runId' | 'reading'>>;

type ProgressParams = { readonly change: LookProgress };

type Params = TeamThreadText & {
  readonly turns: ReadonlyArray<TeamChatTurn>;
  readonly question: string;
  readonly onProgress: (params: ProgressParams) => void;
  readonly isGone: () => boolean;
};

type Read = Pick<
  TeamChatTurn,
  'check' | 'sources' | 'readers' | 'spend' | 'isAtLimit' | 'hasMeeting'
> & { readonly answer: string };

type Kept = Pick<TeamChatTurn, 'sources' | 'readers' | 'spend' | 'isAtLimit'>;

type ThreadAnswer =
  | ({ readonly isOk: true } & Read)
  | { readonly isOk: false; readonly message: string; readonly kept?: Kept };

type FailedParams = { readonly message: string };

type ResultParams = { readonly result: LookResult };

type CoverParams = { readonly cover: string | null };

const { rounds, reads, codeReads, lookMs, answerMs } = THREAD_LOOK_LIMITS;
const MAX_QUESTION = 2000;
const NO_QUESTION = 'Write a question about this thread.';
const WRITING = 'Writing the answer';
const GONE = { isOk: false, message: 'You stopped it.' } as const;
const ONLY_ON_PRESS: LookResult = {
  source: 'the code of the person',
  text: '',
  note: 'Here an agent looks only after they press Check in your code, which shows under your answer. Answer with what you have, and write check.',
  sources: [],
  isMeeting: false,
};

const REFUSED_ACCOUNT: LookResult = {
  source: 'the code of the person',
  text: '',
  note: 'An account with no words, or with a link or an address in it, is refused. Write it in plain words.',
  sources: [],
  isMeeting: false,
};

const threadSourceOf = ({ cover }: CoverParams): LookSource => ({
  key: HERE_KEY,
  label: cover === null ? 'This thread' : `${cover.charAt(0).toUpperCase()}${cover.slice(1)}`,
  read: 'whole',
  place: null,
  replaces: [],
});

export const threadAnswerOf = async ({
  workspaceId,
  thread,
  messages,
  words,
  turns,
  question,
  onProgress,
  isGone,
}: Params): Promise<ThreadAnswer> => {
  const asked = mailFactLineOf({ text: question, max: MAX_QUESTION });
  if (asked === '') {
    return { isOk: false, message: NO_QUESTION };
  }
  if (mailReaderOf({ workspaceId }) === null) {
    return { isOk: false, message: NO_THREAD_READER };
  }
  const { channelId } = thread;
  const quote = threadQuoteOf({ messages, words, isTalk: thread.threadTs === TEAM_TALK });
  const earlier = mailChatLinesOf({ turns, about: 'the thread' });
  const handles = handleTableOf();
  const linked = linkedThreadsOf({ workspaceId, thread, messages, handles });
  const labels = new Map<string, string>();
  const done = new Set<string>();
  const failed = new Set<ProviderId>();
  const readers = new Map<ProviderId, MailReader>();
  const spends: Array<UsageSpend> = [];
  const channel = useAppStore
    .getState()
    .teamFeeds[workspaceId]?.channels.find((one) => one.channelId === channelId);
  let isClosed = channel?.kind !== 'public';
  let isConfirmed = false;
  let isAtLimit = false;
  let isEnough = false;
  let readsLeft: number = reads;
  let codeLeft: number = codeReads;
  let isCodeRefused = false;
  let offered: MailCodeCheck | null = null;
  let looked: Parameters<typeof withoutMeetings>[0] = {
    results: [],
    sources: [threadSourceOf({ cover: quote.cover })],
  };

  const endsAt = Date.now() + lookMs;
  const looksUntil = endsAt - answerMs;
  let routing =
    isClosed || mailCheckProjectsOf({ workspaceId }).length === 0
      ? null
      : await confinedRoutingOf({ workspaceId });

  const isTimeUp = (): boolean => Date.now() >= looksUntil;
  const failedOf = ({ message }: FailedParams): ThreadAnswer => {
    const spend = sumSpendOf({ spends });
    const isEmpty = readers.size === 0 && spend.usd === null && spend.tokens === null;
    return isEmpty
      ? { isOk: false, message }
      : {
          isOk: false,
          message,
          kept: { sources: looked.sources, readers: [...readers.values()], spend, isAtLimit },
        };
  };
  const closeUnlessPublic = async (): Promise<void> => {
    if (!isClosed && !isConfirmed) {
      isConfirmed = await isThreadPublic({ workspaceId, channelId });
      isClosed = !isConfirmed;
    }
  };
  const add = ({ result }: ResultParams): void => {
    looked = {
      results: [...looked.results, result],
      sources: withLookSources({ sources: looked.sources, added: result.sources }),
    };
  };

  for (let round = 1; round <= rounds; round += 1) {
    const meetingReaders = await meetingReadersOf({ workspaceId });
    if (meetingReaders.length === 0) {
      looked = withoutMeetings(looked);
    }
    const hasMeeting = looked.results.some(({ isMeeting }) => isMeeting);
    const open = threadOfferOf({ workspaceId, channelId, isClosed, meetingReaders });
    const offer = codeLeft > 0 ? open : { ...open, projects: [] };
    const isLast = round === rounds || isAtLimit || isEnough;
    const isCodeOnPress = isClosed || routing === null;
    const blocks = lookBlocksOf({ results: looked.results });
    const refused = hasMeeting
      ? PROVIDER_IDS.filter((providerId) => !meetingReaders.includes(providerId))
      : [];
    const skipped = [...failed, ...refused];
    const seen = new Set<ProviderId>();
    let hasRunOver = false;
    const read = await readMailAnswer({
      workspaceId,
      systemPrompt: threadSystemPromptOf({ offer, isCodeOnPress, isLast }),
      userMessage: [
        `Projects with the code of the person: ${JSON.stringify(offer.projects)}`,
        `Trackers of the person: ${JSON.stringify(offer.trackers)}`,
        `Threads linked in the messages: ${JSON.stringify(linked)}`,
        threadPersonLineOf({ workspaceId, words }),
        quote.text,
        ...earlier,
        ...blocks,
        `The person asks now: ${JSON.stringify(asked)}`,
      ].join('\n\n'),
      skipped: mailReaderOf({ workspaceId, skipped }) === null ? refused : skipped,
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
      parse: ({ answer }) =>
        threadSaidOf({
          answer,
          allowed: [quote.text, ...earlier, asked, ...blocks].join('\n'),
          offer,
          handles,
          done,
          isCodeOnPress,
          isLast,
        }),
    });
    if (isGone()) {
      return GONE;
    }
    const answeredBy = read.isOk ? read.readBy.providerId : null;
    [...seen]
      .filter((providerId) => providerId !== answeredBy)
      .forEach((providerId) => failed.add(providerId));
    if (!read.isOk) {
      if (isLast || !(hasRunOver || isTimeUp())) {
        return failedOf({ message: read.message });
      }
      isAtLimit = true;
      onProgress({ change: { runId: null, reading: WRITING } });
      continue;
    }
    const { answer, needs, check, isCheckRefused } = read.value;
    readers.set(read.readBy.providerId, read.readBy);
    const codeNeed = needs.find((need) => need.from === 'code');
    const isOnPress = isCodeOnPress && needs.every(({ from }) => from === 'code');
    if (answer !== null && (isLast || needs.length === 0 || isOnPress)) {
      const asksCode = codeNeed === undefined ? null : mailCheckOfferOf(codeNeed);
      const offers = isCodeOnPress ? (check ?? asksCode ?? offered) : null;
      const isCodeMissed =
        offers === null && (isCodeRefused || isCheckRefused || codeNeed?.account === null);
      const missedCode = missedSourceOf({
        need: { from: 'code', account: null },
        offer: open,
        context: { channelId, labels },
      });
      return {
        isOk: true,
        answer,
        check: offers,
        sources: withLookSources({
          sources: looked.sources,
          added: isCodeMissed ? [missedCode] : [],
        }),
        readers: [...readers.values()],
        spend: sumSpendOf({ spends }),
        isAtLimit: isAtLimit || (needs.length > 0 && !isOnPress),
        hasMeeting,
      };
    }
    const before = done.size;
    for (const need of needs) {
      if ((need.from === 'code' ? codeLeft : readsLeft) === 0 || isTimeUp()) {
        isAtLimit = true;
        break;
      }
      done.add(JSON.stringify(need));
      const context = { workspaceId, channelId, handles, labels };
      const missed = missedSourceOf({ need, offer, context });
      const reading = `Reading ${missed.label}`;
      if (need.from !== 'code') {
        if (need.from === 'tasks' || need.from === 'task') {
          await closeUnlessPublic();
        }
        if (isGone()) {
          return GONE;
        }
        onProgress({ change: { runId: null, reading } });
        readsLeft -= 1;
        add({ result: await readThreadNeed({ need, offer, context: { ...context, isClosed } }) });
        continue;
      }
      const { account } = need;
      if (account === null) {
        isCodeRefused = true;
        add({ result: REFUSED_ACCOUNT });
        continue;
      }
      await closeUnlessPublic();
      if (isGone()) {
        return GONE;
      }
      if (isClosed || routing === null) {
        offered = mailCheckOfferOf({ account });
        add({ result: ONLY_ON_PRESS });
        continue;
      }
      onProgress({ change: { runId: null, reading } });
      codeLeft -= 1;
      isCodeRefused = false;
      const code = await readCodeNeed({
        workspaceId,
        question: asked,
        account,
        routing,
        missed,
        limitMs: looksUntil - Date.now(),
        isGone,
      });
      if (code.readBy !== null) {
        readers.set(code.readBy.providerId, code.readBy);
      }
      if (code.spend !== null) {
        spends.push(code.spend);
      }
      isAtLimit = isAtLimit || code.isOutOfTime || isTimeUp();
      if (code.isUnconfined) {
        routing = null;
        codeLeft += 1;
        offered = mailCheckOfferOf({ account });
        add({ result: { ...ONLY_ON_PRESS, sources: code.result.sources } });
        continue;
      }
      add(code);
    }
    if (isGone()) {
      return GONE;
    }
    isClosed = isClosed || looked.results.some(({ isMeeting }) => isMeeting);
    isEnough = done.size === before;
    onProgress({ change: { runId: null, reading: WRITING } });
  }
  return GONE;
};
