import type { KeyboardEvent } from 'react';
import { isTypingTarget } from '../../shared/keyboard/isTypingTarget';
import type { Plan } from '../commands/plan';

type Params = {
  readonly event: KeyboardEvent;
  readonly plan: Plan | null;
};

export type PageKey =
  | { readonly kind: 'confirm'; readonly stepIndex: number }
  | { readonly kind: 'pick'; readonly stepIndex: number; readonly candidateIndex: number };

const ACTIVE_SELECTOR = 'button, a, [role="option"], [role="menuitem"]';

export const pageKeyOf = ({ event, plan }: Params): PageKey | null => {
  if (plan === null || plan.status !== 'needs' || event.nativeEvent.isComposing) {
    return null;
  }
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) {
    return null;
  }
  if (isTypingTarget(event.target)) {
    return null;
  }
  const step = plan.steps.find((candidate) => candidate.status === 'needs');
  const pending = step?.pending ?? null;
  if (step === undefined || pending === null) {
    return null;
  }
  if (pending.kind === 'confirm') {
    const isOnControl =
      event.target instanceof Element && event.target.closest(ACTIVE_SELECTOR) !== null;
    return event.key === 'Enter' && !isOnControl
      ? { kind: 'confirm', stepIndex: step.index }
      : null;
  }
  const picked = Number.parseInt(event.key, 10);
  if (Number.isNaN(picked) || picked < 1 || picked > pending.candidates.length) {
    return null;
  }
  return { kind: 'pick', stepIndex: step.index, candidateIndex: picked - 1 };
};
