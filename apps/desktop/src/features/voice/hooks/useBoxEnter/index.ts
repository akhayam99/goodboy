import type { KeyboardEvent } from 'react';
import { useAppStore } from '../../../../store';
import { CONFIRM_READ_MS } from '../../confirmReadMs';
import { planHereOf } from '../../planHereOf';

export const useBoxEnter = (): ((event: KeyboardEvent<HTMLElement>) => void) => (event) => {
  const hasModifier = event.metaKey || event.ctrlKey || event.altKey || event.shiftKey;
  const isPlainEnter = event.key === 'Enter' && !hasModifier && !event.repeat;
  if (!isPlainEnter || event.nativeEvent.isComposing) {
    return;
  }
  const isInField = event.target instanceof HTMLTextAreaElement && event.target.value === '';
  const state = useAppStore.getState();
  const plan = planHereOf({ state });
  const step = plan?.steps.find((candidate) => candidate.pending?.kind === 'confirm');
  const wait = state.voiceConfirmWait;
  if (!isInField || plan === null || step === undefined || wait?.planId !== plan.id) {
    return;
  }
  if (wait.stepIndex !== step.index || Date.now() - wait.askedAt < CONFIRM_READ_MS) {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  void state.confirmStep({ planId: plan.id, stepIndex: step.index });
};
