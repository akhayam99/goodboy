import { useCallback, useRef } from 'react';
import type { Plan } from '../../../commands/plan';
import { useAppStore } from '../../../../store';
import { useShortcut } from '../../../../shared/keyboard/useShortcut';
import { pageKeyOf } from '../../pageKeyOf';
import { VOICE_CARD_SELECTOR } from '../../voiceCardSelector';

type Params = {
  readonly plan: Plan | null;
};

const DECLINE = { canDecline: true } as const;

type TargetParams = {
  readonly target: EventTarget | null;
};

const isCardOrPage = ({ target }: TargetParams): boolean =>
  !(target instanceof Element) ||
  target === document.body ||
  target === document.documentElement ||
  (target instanceof Element && target.closest(VOICE_CARD_SELECTOR) !== null);

export const useFloatKeys = ({ plan }: Params): void => {
  const planRef = useRef(plan);
  planRef.current = plan;
  const isActive = plan !== null && plan.status === 'needs';

  const onKey = useCallback((event: KeyboardEvent): boolean => {
    const current = planRef.current;
    const key = pageKeyOf({ event, plan: current });
    if (key === null || current === null) {
      return false;
    }
    if (key.kind === 'confirm' && !isCardOrPage({ target: event.target })) {
      return false;
    }
    const state = useAppStore.getState();
    const target = { planId: current.id, stepIndex: key.stepIndex };
    if (key.kind === 'confirm') {
      void state.confirmStep(target);
      return true;
    }
    void state.pickCandidate({ ...target, candidateIndex: key.candidateIndex });
    return true;
  }, []);

  useShortcut('voice.confirmStep', onKey, isActive, DECLINE);
  useShortcut('voice.pickFirst', onKey, isActive, DECLINE);
  useShortcut('voice.pickSecond', onKey, isActive, DECLINE);
  useShortcut('voice.pickThird', onKey, isActive, DECLINE);
};
