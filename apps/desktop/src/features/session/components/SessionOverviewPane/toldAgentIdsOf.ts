import type { OpenQuestion } from '@goodboy/types';
import type { ActionCardModel } from '../../central/next/actionCardsOf';
import type { SessionPermissionAsk } from './useSessionPermissionAsk';

type Params = {
  readonly cards: ReadonlyArray<ActionCardModel>;
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly permission: SessionPermissionAsk | null;
};

type CardParams = {
  readonly card: ActionCardModel;
};

const agentIdsOfCard = ({ card }: CardParams): ReadonlyArray<string> => {
  const { source } = card;
  if (source.kind === 'auto') {
    return [source.target.agentId, source.target.rootAgentId];
  }
  if (source.kind === 'owner') {
    return source.owner.item?.entry.kind === 'agent' ? [source.owner.item.entry.agent.id] : [];
  }
  const { payload } = source.suggestion;
  return 'agentId' in payload && payload.agentId !== null ? [payload.agentId] : [];
};

export const toldAgentIdsOf = ({ cards, questions, permission }: Params): ReadonlySet<string> =>
  new Set([
    ...cards.flatMap((card) => agentIdsOfCard({ card })),
    ...questions.flatMap((question) =>
      question.createdByAgentId == null ? [] : [question.createdByAgentId],
    ),
    ...(permission === null ? [] : [permission.agentId]),
  ]);
