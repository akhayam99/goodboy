import { boardLanesOf } from '../../../commands/answers/boardLanesOf';
import { SESSION_STAGE_META } from '../../../session/session-stage';
import type { LookParams } from './lookParams';
import { projectNameOf } from './projectNameOf';
import { sessionRefOf } from './sessionRefOf';

const MAX_CARDS = 12;
const COLUMNS = ['attention', 'running', 'review', 'building'] as const;

export const lookBoard = ({ state, handles }: LookParams) => {
  const { byStage, lanes } = boardLanesOf({ state });
  return {
    columns: COLUMNS.map((stage) => {
      const cards = (stage === 'attention' ? byStage.get(stage) : lanes.get(stage)) ?? [];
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
