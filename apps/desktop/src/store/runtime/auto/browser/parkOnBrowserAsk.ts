import { browserAskOf } from '@goodboy/core/auto';
import type { Context } from '../finish/reviseParams';
import type { BrowserAskRead, OpenBrowserAsk } from '../ports';
import { browserAskQuestion } from './browserAskQuestion';

type ParkOutcome =
  Readonly<{ kind: 'paused'; questionId: string }> | Readonly<{ kind: 'dropped'; reason: string }>;

type ReadParams = {
  readonly read: BrowserAskRead;
};

const openAskOf = ({ read }: ReadParams): OpenBrowserAsk | null => {
  if (read.kind === 'unread') {
    return read.seen;
  }
  return read.kind === 'open' ? read : null;
};

export const parkOnBrowserAsk = async ({
  ctx,
  ended,
  tree,
  delegation,
  attempt,
  closing,
}: Context): Promise<ParkOutcome | null> => {
  const ask = browserAskOf({ request: delegation.request });
  if (ask === null || ask.tabId === null) {
    return null;
  }
  const tab = { sessionId: tree.sessionId, site: ask.site, tabId: ask.tabId };
  if (ended.exit !== 'ok') {
    await ctx.ports.dropBrowserAsk(tab);
    return null;
  }
  const open = openAskOf({ read: await ctx.ports.readBrowserAsk(tab) });
  if (open === null) {
    return null;
  }
  const questionId = browserAskQuestion.idOf({ askId: open.askId, attemptId: attempt.id });
  const settled = await ctx.scheduler.settleAttempt({
    attemptId: attempt.id,
    generation: ended.generation,
    ending: {
      kind: 'paused',
      questionId,
      isAskedOnPage: true,
      costUsd: ended.costUsd,
      resultSnapshot: { question: `"${open.label}" on ${ask.site}`, tail: closing.summary },
    },
  });
  return settled.kind === 'settled'
    ? { kind: 'paused', questionId }
    : { kind: 'dropped', reason: settled.reason };
};
