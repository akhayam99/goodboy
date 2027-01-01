import type { ConversationDecision } from './conversationDecision';

type Params = {
  readonly decisions: ReadonlyArray<ConversationDecision>;
};

type RankParams = {
  readonly decision: ConversationDecision;
};

const decisionRankOf = ({ decision }: RankParams): number =>
  decision.isBlocking ? Number.NEGATIVE_INFINITY : (decision.askedAtMs ?? Number.POSITIVE_INFINITY);

const byRankOf = ({ decisions }: Params): ReadonlyArray<ConversationDecision> =>
  decisions
    .map((decision, index) => ({ decision, index, rank: decisionRankOf({ decision }) }))
    .sort((first, second) =>
      first.rank === second.rank ? first.index - second.index : first.rank - second.rank,
    )
    .map((entry) => entry.decision);

export const orderedDecisionsOf = ({ decisions }: Params): ReadonlyArray<ConversationDecision> => {
  const sorted = byRankOf({ decisions });
  const lastAsk = sorted.filter((decision) => decision.isAgentAsk === true).at(-1);
  if (lastAsk === undefined) {
    return sorted;
  }
  const retries = sorted.filter((decision) => decision.isRetry === true);
  return sorted
    .filter((decision) => decision.isRetry !== true)
    .flatMap((decision) => (decision === lastAsk ? [decision, ...retries] : [decision]));
};
