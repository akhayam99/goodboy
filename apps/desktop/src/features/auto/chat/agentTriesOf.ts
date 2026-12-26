import type { AutoDelegation } from '@goodboy/db';
import type { AgentId } from '@goodboy/types';
import { delegationReplacesOf } from '../delegationReplacesOf';
import { delegationSentenceOf } from '../delegationSentenceOf';
import { failoverOf } from '../graph/failoverOf';
import { isAutoDelegationDeclined } from '../isAutoDelegationDeclined';
import { isAutoDelegationSuperseded } from '../isAutoDelegationSuperseded';
import { listField } from './readJson';
import { withFullStopOf } from './withFullStopOf';

export type AgentTry = Readonly<{
  key: string;
  text: string;
  agentId: AgentId | null;
}>;

type Params = {
  readonly delegation: AutoDelegation;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

type LineParams = {
  readonly line: string;
};

type OwnParams = {
  readonly delegation: AutoDelegation;
};

const AGAIN = 'It was started again.';

const moveTextOf = ({ line }: LineParams): string => {
  const { from, to, reason } = failoverOf({ line });
  if (from === null || to === null) {
    return AGAIN;
  }
  const why = reason === null ? 'stopped' : `stopped: ${reason}`;
  return `${from} ${why}. The work went on with ${to}, from the same files.`;
};

const movesOf = ({ delegation }: OwnParams): ReadonlyArray<AgentTry> =>
  listField({ source: delegation.routing, key: 'failovers' }).flatMap((line, index) =>
    typeof line === 'string'
      ? [{ key: `${delegation.id}:move:${index}`, text: moveTextOf({ line }), agentId: null }]
      : [],
  );

const isLinkedTo = ({ delegation, delegations }: Params): boolean =>
  delegations.some(
    (later) =>
      later.id !== delegation.id &&
      !later.isAdopted &&
      !isAutoDelegationDeclined({ delegation: later }) &&
      (later.retryOf === delegation.id ||
        delegationReplacesOf({ delegation: later }) === delegation.id),
  );

const nextTryOf = ({ delegation, delegations }: Params): AutoDelegation | null => {
  const later = delegations
    .filter((candidate) => candidate.createdAt > delegation.createdAt)
    .sort((first, second) => first.createdAt - second.createdAt);
  const isLinked = isLinkedTo({ delegation, delegations: later });
  return (
    later.find((candidate) =>
      isLinked
        ? isLinkedTo({ delegation, delegations: [candidate] })
        : isAutoDelegationSuperseded({ delegation, delegations: [candidate], isAnyRole: false }),
    ) ?? null
  );
};

export const agentTriesOf = ({ delegation, delegations }: Params): ReadonlyArray<AgentTry> => {
  const earlier = delegations
    .filter(
      (candidate) =>
        candidate.outcome === 'failed' &&
        candidate.createdAt < delegation.createdAt &&
        nextTryOf({ delegation: candidate, delegations })?.id === delegation.id,
    )
    .sort((first, second) => first.createdAt - second.createdAt)
    .flatMap((failed): ReadonlyArray<AgentTry> => {
      const reason = delegationSentenceOf({ delegation: failed }) ?? 'It failed';
      return [
        ...agentTriesOf({ delegation: failed, delegations }),
        {
          key: failed.id,
          text: `${withFullStopOf({ text: reason })} The Lead started it again.`,
          agentId: failed.childAgentId === delegation.childAgentId ? null : failed.childAgentId,
        },
      ];
    });
  return [...earlier, ...movesOf({ delegation })];
};
