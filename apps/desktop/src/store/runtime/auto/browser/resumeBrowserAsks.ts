import { browserAskOf } from '@goodboy/core/auto';
import { queryCallOf } from '@goodboy/core/query-call';
import {
  autoCountRunSlotAttemptStatement,
  casAutoDelegationStateStatement,
  getAutoTree,
  insertAutoAttemptStatement,
  insertAutoReservationStatement,
  listAutoAttemptsOfDelegation,
  listOpenAutoDelegations,
  type AutoAttempt,
  type AutoDelegation,
  type AutoTree,
} from '@goodboy/db';
import { brandId, type AutoAttemptId, type AutoReservationId } from '@goodboy/types';
import { isRecord, textOf } from '@goodboy/types/helpers';
import { isWindows } from '../../../../shared/platform/isWindows';
import type { AgentVerbContext } from '../verbContext';
import { askBrowserAgain } from './askBrowserAgain';
import { browserAskQuestion } from './browserAskQuestion';

type Params = Readonly<{
  ctx: AgentVerbContext;
  treeId: AutoTree['id'];
}>;

type ParkedParams = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  delegation: AutoDelegation;
}>;

type NextParams = ParkedParams &
  Readonly<{
    attempt: AutoAttempt;
    askId: string;
    tabId: string;
  }>;

const ABORT_ATTEMPT = 'browser_ask_attempt';
const ABORT_DELEGATION = 'browser_ask_delegation';
const ABORT_TREE = 'browser_ask_tree';

const goOn = async ({
  ctx,
  tree,
  delegation,
  attempt,
  askId,
  tabId,
}: NextParams): Promise<boolean> => {
  const nowMs = ctx.now();
  const nextId = brandId<AutoAttemptId>({ value: ctx.ports.newId() });
  const call = `${queryCallOf({ isWindows: isWindows() })} browser wait --tab ${tabId} --ask ${askId}`;
  const snapshot = isRecord(attempt.resultSnapshot) ? attempt.resultSnapshot : {};
  const outcome = await ctx.db.transaction({
    statements: [
      {
        sql: `SELECT 1 FROM auto_attempts WHERE id = ? AND state = 'paused' AND question_id = ?`,
        params: [attempt.id, attempt.questionId],
        abortWhen: 'noRows',
        abortCode: ABORT_ATTEMPT,
      },
      autoCountRunSlotAttemptStatement({
        treeId: tree.id,
        ownerId: ctx.scheduler.ownerId,
        generation: tree.generation,
        nowMs,
        abortCode: ABORT_TREE,
      }),
      casAutoDelegationStateStatement({
        delegationId: delegation.id,
        generation: tree.generation,
        from: ['paused'],
        to: 'accepted',
        abortCode: ABORT_DELEGATION,
      }),
      insertAutoAttemptStatement({
        id: nextId,
        delegationId: delegation.id,
        treeId: tree.id,
        generation: tree.generation,
        baseline: {
          resume: {
            questionId: attempt.questionId,
            question: textOf({ value: snapshot['question'] }) ?? '',
            answer: `Run \`${call}\` to hear what happened, then go on from that step. Never repeat the act.`,
            tail: textOf({ value: snapshot['tail'] }) ?? '',
            isOnPage: true,
          },
        },
        writeSet: null,
        nowMs,
      }),
      insertAutoReservationStatement({
        id: brandId<AutoReservationId>({ value: `reservation-${nextId}` }),
        treeId: tree.id,
        ownerKind: 'attempt',
        ownerId: nextId,
        reservedUsd: 0,
        nowMs,
      }),
    ],
  });
  return outcome.status === 'committed';
};

const resumeOne = async ({ ctx, tree, delegation }: ParkedParams): Promise<boolean> => {
  const attempts = await listAutoAttemptsOfDelegation({ db: ctx.db, delegationId: delegation.id });
  const attempt = attempts[attempts.length - 1];
  const askId = browserAskQuestion.askIdOf({ questionId: attempt?.questionId ?? null });
  const ask = browserAskOf({ request: delegation.request });
  if (attempt === undefined || askId === null || ask === null || ask.tabId === null) {
    return false;
  }
  const { site, tabId } = ask;
  const read = await ctx.ports.readBrowserAsk({ sessionId: tree.sessionId, site, tabId });
  if (read.kind === 'unread' || (read.kind === 'open' && read.askId === askId)) {
    return false;
  }
  return read.kind === 'forgotten'
    ? askBrowserAgain({ ctx, tree, delegation, attempt })
    : goOn({ ctx, tree, delegation, attempt, askId, tabId });
};

export const resumeBrowserAsks = async ({ ctx, treeId }: Params): Promise<boolean> => {
  const isOwner = await ctx.scheduler.claim({ treeId });
  const tree = isOwner ? await getAutoTree({ db: ctx.db, treeId }) : null;
  if (tree === null || tree.stopState !== 'none') {
    return false;
  }
  const open = await listOpenAutoDelegations({ db: ctx.db, treeId });
  let hasResumed = false;
  for (const delegation of open) {
    if (delegation.state === 'paused' && !delegation.isStopping) {
      hasResumed = (await resumeOne({ ctx, tree, delegation })) || hasResumed;
    }
  }
  return hasResumed;
};
