import type { VoiceTurnEntry } from '../../store/slices/voice/state';
import type { Plan } from '../commands/plan';

type Params = {
  readonly plan: Plan | null;
  readonly turn: VoiceTurnEntry | null;
};

export const isAnsweredAfterAsk = ({ plan, turn }: Params): boolean => {
  const askedAt = plan?.steps.find((step) => step.status === 'needs')?.askedAt;
  return (
    plan !== null &&
    turn !== null &&
    askedAt !== undefined &&
    turn.id !== plan.id &&
    turn.items.some((item) => item.kind === 'answer') &&
    Date.parse(turn.createdAt) > askedAt
  );
};
