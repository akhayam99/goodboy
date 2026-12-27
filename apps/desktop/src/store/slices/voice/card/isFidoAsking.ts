import { selectGridTool } from '../../drawer/selectGridTool';
import type { AppStore } from '../../../store';
import { cardKeyOf } from '../../../../features/voice/cardKeyOf';
import { openChoiceOf } from '../../../../features/voice/openChoiceOf';
import { openChoiceTurnIdOf } from '../../../../features/voice/openChoiceTurnIdOf';
import { planHereOf } from '../../../../features/voice/planHereOf';

type Params = {
  readonly state: AppStore;
};

const isPlanAsking = ({ state }: Params): boolean => {
  const plan = planHereOf({ state });
  return (
    plan?.status === 'needs' &&
    plan.steps.some((step) => step.status === 'needs' && step.pending !== null)
  );
};

const isChoiceShown = ({ state }: Params): boolean => {
  const turnId = openChoiceTurnIdOf({ state });
  const turn = turnId === null ? undefined : state.voiceTurns[turnId];
  const open = turn === undefined ? null : openChoiceOf({ items: turn.items });
  if (turn === undefined || open === null) {
    return false;
  }
  const key = cardKeyOf({
    view: {
      kind: 'question',
      source: 'turn',
      id: turn.id,
      stepIndex: 0,
      sentence: open.choice.question,
      options: [],
    },
  });
  return (
    state.voiceCardDismissedKey !== key || selectGridTool({ state, kind: 'assistant' }) !== null
  );
};

export const isFidoAsking = ({ state }: Params): boolean =>
  isPlanAsking({ state }) || isChoiceShown({ state });
