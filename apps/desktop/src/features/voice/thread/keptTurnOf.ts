import type { VoiceTurnItem } from '@goodboy/types';
import type { Plan } from '../../commands/plan';
import { hasMailRead } from './hasMailRead';
import { MAIL_NOT_KEPT } from './MAIL_NOT_KEPT';
import { turnMemoryOf } from './turnMemoryOf';
import type { VoiceTurnInput } from './voiceTurnInput';

type Params = {
  readonly turn: VoiceTurnInput;
  readonly items: ReadonlyArray<VoiceTurnItem>;
  readonly plan: Plan | null;
};

export const keptTurnOf = ({ turn, items, plan }: Params): VoiceTurnInput => {
  const whole = { ...turn, ...turnMemoryOf({ items, plan }) };
  if (!hasMailRead({ items })) {
    return whole;
  }
  const { answer: _answer, asked, ...rest } = whole;
  return {
    ...rest,
    headline: MAIL_NOT_KEPT,
    refs: [],
    ...(asked !== undefined && { asked: { ...asked, question: MAIL_NOT_KEPT, options: [] } }),
  };
};
