import { browserActLineOf, browserAskOf } from '@goodboy/core/auto';
import {
  AUTO_OWNER_GUARD_SQL,
  autoOwnerGuardParams,
  casAutoDelegationStateStatement,
  endAutoAttemptStatement,
  reconcileAutoReservationStatement,
  type AutoAttempt,
  type AutoDelegation,
  type AutoTree,
} from '@goodboy/db';
import { isWindows } from '../../../../shared/platform/isWindows';
import { textFieldOf } from '../../../../shared/utils/textFieldOf';
import type { AgentVerbContext } from '../verbContext';

type Params = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  delegation: AutoDelegation;
  attempt: AutoAttempt;
}>;

const ABORT_TREE = 'browser_again_tree';
const ABORT_ATTEMPT = 'browser_again_attempt';
const ABORT_RESERVATION = 'browser_again_reservation';
const ABORT_DELEGATION = 'browser_again_delegation';
const END_REASON = 'interrupted';

export const askBrowserAgain = async ({
  ctx,
  tree,
  delegation,
  attempt,
}: Params): Promise<boolean> => {
  const ask = browserAskOf({ request: delegation.request });
  if (ask === null || ask.tabId === null || delegation.isStopping) {
    return false;
  }
  if (ctx.ports.readLentTab({ sessionId: tree.sessionId, site: ask.site }) !== null) {
    return false;
  }
  const oldLine = `\n\n${browserActLineOf({ tabId: ask.tabId, site: ask.site, isWindows: isWindows() })}`;
  const kickoff = textFieldOf({ source: delegation.request, key: 'kickoff' }) ?? '';
  const nowMs = ctx.now();
  const outcome = await ctx.db.transaction({
    statements: [
      {
        sql: `SELECT 1 FROM auto_trees
          WHERE id = ? AND generation = ? AND stop_state = 'none' AND ${AUTO_OWNER_GUARD_SQL}`,
        params: [
          tree.id,
          tree.generation,
          ...autoOwnerGuardParams({ ownerId: ctx.scheduler.ownerId, nowMs }),
        ],
        abortWhen: 'noRows',
        abortCode: ABORT_TREE,
      },
      endAutoAttemptStatement({
        attemptId: attempt.id,
        generation: tree.generation,
        outcome: 'failed',
        endReason: END_REASON,
        resultSnapshot: null,
        nowMs,
        abortCode: ABORT_ATTEMPT,
      }),
      reconcileAutoReservationStatement({
        treeId: tree.id,
        ownerKind: 'attempt',
        ownerId: attempt.id,
        costUsd: null,
        nowMs,
        abortCode: ABORT_RESERVATION,
      }),
      casAutoDelegationStateStatement({
        delegationId: delegation.id,
        generation: tree.generation,
        from: ['starting', 'running'],
        to: 'awaiting_confirm',
        abortCode: ABORT_DELEGATION,
      }),
      {
        sql: 'UPDATE auto_delegations SET request_json = ? WHERE id = ?',
        params: [
          JSON.stringify({
            ...delegation.request,
            browser: { url: ask.url, site: ask.site, isRestarted: true },
            kickoff: kickoff.replace(oldLine, ''),
            isStartConfirmed: false,
          }),
          delegation.id,
        ],
      },
      {
        sql: 'UPDATE auto_trees SET phase_rev = phase_rev + 1, updated_at = ? WHERE id = ?',
        params: [nowMs, tree.id],
      },
    ],
  });
  return outcome.status === 'committed';
};
