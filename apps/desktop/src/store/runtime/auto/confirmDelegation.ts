import { browserAskOf } from '@goodboy/core/auto';
import {
  AUTO_OWNER_GUARD_SQL,
  autoOwnerGuardParams,
  casAutoDelegationStateStatement,
  getAutoDelegation,
  type Statement,
} from '@goodboy/db';
import type { AutoDelegationId } from '@goodboy/types';
import { readPlanApprovalGuards } from './admission/readPlanApprovalGuards';
import { writerInputRefsOf } from './admission/writerInputRefsOf';
import { declineReasonOf } from './browser/declineReasonOf';
import { nextAttemptStatementsOf } from './browser/nextAttemptStatementsOf';
import { startedRequestOf } from './browser/startedRequestOf';
import { declineStatementsOf } from './proposals/declineStatementsOf';
import type { AgentVerbContext } from './verbContext';

export type ConfirmDelegationParams = Readonly<{
  ctx: AgentVerbContext;
  delegationId: AutoDelegationId;
  decision: 'confirm' | 'decline';
  hint?: string;
  tabId?: string;
  site?: string;
  isRetired?: boolean;
}>;

export type ConfirmDelegationOutcome = 'confirmed' | 'declined' | 'lost' | 'refused';

const ABORT_TREE = 'confirm_tree';
const ABORT_STATE = 'confirm_state';
const ABORT_PLAN = 'confirm_plan';

export const confirmDelegation = async ({
  ctx,
  delegationId,
  decision,
  hint,
  tabId,
  site,
  isRetired = false,
}: ConfirmDelegationParams): Promise<ConfirmDelegationOutcome> => {
  const delegation = await getAutoDelegation({ db: ctx.db, delegationId });
  if (delegation === null || delegation.state !== 'awaiting_confirm') {
    return 'lost';
  }
  const nowMs = ctx.now();
  const guard: Statement = {
    sql: `SELECT 1 FROM auto_trees
      WHERE id = ? AND generation = ? AND stop_state = 'none' AND ${AUTO_OWNER_GUARD_SQL}`,
    params: [
      delegation.treeId,
      delegation.generation,
      ...autoOwnerGuardParams({ ownerId: ctx.scheduler.ownerId, nowMs }),
    ],
    abortWhen: 'noRows',
    abortCode: ABORT_TREE,
  };
  if (decision === 'confirm') {
    const userHint = hint?.trim() ?? '';
    const ask = browserAskOf({ request: delegation.request });
    if (ask !== null && tabId === undefined) {
      return 'refused';
    }
    const request =
      ask === null || tabId === undefined
        ? delegation.request
        : startedRequestOf({
            request: delegation.request,
            ask,
            tabId,
            site: site ?? ask.site,
          });
    const task = typeof request['task'] === 'string' ? request['task'] : '';
    const kickoff = typeof request['kickoff'] === 'string' ? request['kickoff'] : '';
    const hintNote = `\n\nUSER HINT\n${userHint}`;
    const refs = writerInputRefsOf({ delegation });
    const planGuards =
      refs.length === 0
        ? []
        : await readPlanApprovalGuards({
            db: ctx.db,
            treeId: delegation.treeId,
            refs,
            isPlanApprovalRequired: ctx.ports.isPlanApprovalRequired(),
            abortCode: ABORT_PLAN,
          });
    const outcome = await ctx.db.transaction({
      statements: [
        guard,
        ...planGuards,
        ...(userHint === '' && ask === null
          ? []
          : [
              {
                sql: `UPDATE auto_delegations SET request_json = ?
                WHERE id = ? AND generation = ? AND state = 'awaiting_confirm'`,
                params: [
                  JSON.stringify(
                    userHint === ''
                      ? request
                      : {
                          ...request,
                          hint: userHint,
                          task: task + hintNote,
                          kickoff: kickoff + hintNote,
                        },
                  ),
                  delegationId,
                  delegation.generation,
                ],
              },
            ]),
        ...(ask?.isRestarted === true
          ? await nextAttemptStatementsOf({ ctx, delegation, nowMs })
          : []),
        {
          sql: `UPDATE auto_delegations
            SET request_json = json_set(request_json, '$.isStartConfirmed', json('true'))
            WHERE id = ? AND generation = ? AND state = 'awaiting_confirm'`,
          params: [delegationId, delegation.generation],
        },
        casAutoDelegationStateStatement({
          delegationId,
          generation: delegation.generation,
          from: ['awaiting_confirm'],
          to: 'accepted',
          abortCode: ABORT_STATE,
        }),
        {
          sql: 'UPDATE auto_trees SET phase_rev = phase_rev + 1, updated_at = ? WHERE id = ?',
          params: [nowMs, delegation.treeId],
        },
      ],
    });
    if (outcome.status === 'aborted' && outcome.abortCode === ABORT_PLAN) {
      return 'refused';
    }
    return outcome.status === 'committed' ? 'confirmed' : 'lost';
  }
  const reason = declineReasonOf({ request: delegation.request, isRetired });
  const outcome = await ctx.db.transaction({
    statements: [
      guard,
      ...declineStatementsOf({ delegation, reason, nowMs, abortCode: ABORT_STATE }),
      {
        sql: 'UPDATE auto_trees SET phase_rev = phase_rev + 1, updated_at = ? WHERE id = ?',
        params: [nowMs, delegation.treeId],
      },
    ],
  });
  return outcome.status === 'committed' ? 'declined' : 'lost';
};
