import { attentionCountOf } from '../../../../store/slices/session-view/attentionCountOf';
import { boardLanesOf } from '../../../commands/answers/boardLanesOf';
import { SESSION_STAGE_META } from '../../../session/session-stage';
import type { LookParams } from './lookParams';
import { projectNameOf } from './projectNameOf';
import { sessionRefOf } from './sessionRefOf';

const MAX_CARDS = 12;
const COLUMNS = ['attention', 'running', 'review', 'building'] as const;

export const lookBoard = ({ state, handles }: LookParams) => {
  const { infos, byStage, lanes } = boardLanesOf({ state });
  const waiting = byStage.get('attention') ?? [];
  const { countedIds } = attentionCountOf({
    items: waiting.flatMap(({ id }) => {
      const info = infos[id];
      return info === undefined ? [] : [{ id, info }];
    }),
  });
  const needsYou = waiting.filter((session) => countedIds.includes(session.id));
  return {
    columns: COLUMNS.map((stage) => {
      const cards = stage === 'attention' ? needsYou : (lanes.get(stage) ?? []);
      return {
        column: SESSION_STAGE_META[stage].label,
        count: cards.length,
        cards: cards.slice(0, MAX_CARDS).map((session) => ({
          ...sessionRefOf({ session, handles }),
          project: projectNameOf({ state, session }),
        })),
      };
    }),
  };
};
