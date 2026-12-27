import type { AgentId, SessionDecision, SessionDecisionAuthor } from '@goodboy/types';
import { formatAge } from '../../../../shared/utils/time/formatAge';

type AgentNames = ReadonlyMap<AgentId, string>;

type WhoParams = {
  readonly author: SessionDecisionAuthor;
  readonly agentId: AgentId | null;
  readonly agentNames: AgentNames;
};

const decisionAuthorLabel = ({ author, agentId, agentNames }: WhoParams): string => {
  switch (author) {
    case 'user':
      return 'You';
    case 'summarizer':
      return 'Goodboy';
    case 'agent':
      return agentId === null ? 'An agent' : (agentNames.get(agentId) ?? 'An agent');
    default: {
      const unreachable: never = author;
      return unreachable;
    }
  }
};

type AgeParams = {
  readonly iso: string;
  readonly nowMs: number;
};

export const decisionAge = ({ iso, nowMs }: AgeParams): string => {
  const age = formatAge({ from: iso, now: nowMs });
  return age === '' ? 'just now' : age;
};

type BylineParams = {
  readonly decision: SessionDecision;
  readonly agentNames: AgentNames;
  readonly replaces: number | null;
  readonly nowMs: number;
};

export const activeDecisionByline = ({
  decision,
  agentNames,
  replaces,
  nowMs,
}: BylineParams): string =>
  [
    decisionAuthorLabel({ author: decision.author, agentId: decision.agentId, agentNames }),
    decision.turnOrdinal === null || decision.author === 'user'
      ? null
      : `reply ${decision.turnOrdinal}`,
    decisionAge({ iso: decision.createdAt, nowMs }),
    replaces === null ? null : `replaces ${replaces}`,
  ]
    .filter((part): part is string => part !== null)
    .join(' · ');

type ShortParams = Pick<BylineParams, 'decision' | 'agentNames' | 'nowMs'>;

export const shortDecisionByline = ({ decision, agentNames, nowMs }: ShortParams): string =>
  `${decisionAuthorLabel({ author: decision.author, agentId: decision.agentId, agentNames })}, ${decisionAge({ iso: decision.createdAt, nowMs })}`;

type ClosedParams = {
  readonly decision: SessionDecision;
  readonly agentNames: AgentNames;
};

export type ClosedDecisionByline = {
  readonly author: string;
  readonly verb: 'replaced by' | 'merged into' | 'withdrawn';
  readonly target: number | null;
  readonly closer: string | null;
};

export const closedDecisionByline = ({
  decision,
  agentNames,
}: ClosedParams): ClosedDecisionByline => {
  const author = decisionAuthorLabel({
    author: decision.author,
    agentId: decision.agentId,
    agentNames,
  });
  const closer =
    decision.closedBy === null
      ? null
      : decisionAuthorLabel({
          author: decision.closedBy,
          agentId: decision.closedByAgentId,
          agentNames,
        });
  if (decision.status === 'withdrawn' || decision.replacedBy === null) {
    return { author, verb: 'withdrawn', target: null, closer };
  }
  return {
    author,
    verb: decision.replacedBy > decision.number ? 'replaced by' : 'merged into',
    target: decision.replacedBy,
    closer,
  };
};
