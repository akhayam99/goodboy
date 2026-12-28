import {
  AUTO_OWNER_GUARD_SQL,
  autoOwnerGuardParams,
  listAutoAttemptsOfDelegation,
  type AutoDelegation,
} from '@goodboy/db';
import type { AgentGrant, BridgeOutcome } from '../ports';
import { refuseOutcome } from '../refuseOutcome';
import type { AgentVerbContext } from '../verbContext';
import { queuedMessagesOf } from './queuedMessagesOf';

const ABORT_STARTED = 'message_child_started';

const NEXT =
  'That agent has not started yet, so your text was added to its brief. It reads it when it starts.';

const STARTS_WITH_ANSWER =
  'That agent goes on in a moment with the answer it got. Send the message once it runs.';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly grant: AgentGrant;
  readonly delegation: AutoDelegation;
  readonly text: string;
};

type AcceptedParams = {
  readonly sent: number;
};

export const messageQueuedChild = async ({
  ctx,
  grant,
  delegation,
  text,
}: Params): Promise<BridgeOutcome | 'started'> => {
  const saved = queuedMessagesOf({ delegation });
  const isReplay = saved.some((message) => message.runId === grant.runId && message.text === text);
  const accepted = ({ sent }: AcceptedParams): BridgeOutcome => ({
    isOk: true,
    data: {
      queued: true,
      ...(isReplay && { replayed: true }),
      delegationId: delegation.id,
      sent,
      next: NEXT,
    },
  });
  if (isReplay) {
    return accepted({ sent: saved.length });
  }
  const attempts = await listAutoAttemptsOfDelegation({ db: ctx.db, delegationId: delegation.id });
  if (attempts.length > 0) {
    return refuseOutcome({ code: 'not_running', message: STARTS_WITH_ANSWER });
  }
  const outcome = await ctx.db.transaction({
    statements: [
      {
        sql: `SELECT 1 FROM auto_trees
          WHERE id = ? AND generation = ? AND stop_state = 'none' AND ${AUTO_OWNER_GUARD_SQL}`,
        params: [
          grant.treeId,
          grant.generation,
          ...autoOwnerGuardParams({ ownerId: ctx.scheduler.ownerId, nowMs: ctx.now() }),
        ],
        abortWhen: 'noRows',
        abortCode: 'message_child_tree',
      },
      {
        sql: `SELECT 1 FROM auto_delegations WHERE id = ? AND tree_id = ? AND state = 'accepted'`,
        params: [delegation.id, grant.treeId],
        abortWhen: 'noRows',
        abortCode: ABORT_STARTED,
      },
      {
        sql: `UPDATE auto_delegations
          SET request_json = json_set(request_json, '$.messages', json(?))
          WHERE id = ? AND tree_id = ? AND state = 'accepted'`,
        params: [
          JSON.stringify([...saved, { runId: grant.runId, text }]),
          delegation.id,
          grant.treeId,
        ],
      },
    ],
  });
  if (outcome.status !== 'aborted') {
    return accepted({ sent: saved.length + 1 });
  }
  return outcome.abortCode === ABORT_STARTED
    ? 'started'
    : refuseOutcome({ code: 'generation_changed' });
};
