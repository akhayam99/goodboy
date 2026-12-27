import { useCallback } from 'react';
import type { Plan } from '../../../commands/plan';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { keyOwnerOf } from '../../../../shared/keyboard/keyOwnerOf';
import { isTypingTarget } from '../../../../shared/keyboard/isTypingTarget';
import { useShortcut } from '../../../../shared/keyboard/useShortcut';
import { useCardEscape } from '../useCardEscape';
import { useFloatKeys } from '../useFloatKeys';

type Params = {
  readonly plan: Plan | null;
  readonly openChoiceTurnId: string | null;
  readonly ports: VoicePorts;
};

const DECLINE = { canDecline: true } as const;

const PICKS = [
  ['voice.pickFirst', 0],
  ['voice.pickSecond', 1],
  ['voice.pickThird', 2],
] as const;

export const useAssistantKeys = ({ plan, openChoiceTurnId, ports }: Params): void => {
  const isPlanWaiting = plan !== null && plan.status === 'needs';
  useFloatKeys({ plan });
  useCardEscape({
    onEscape: () => {
      if (plan !== null) {
        void useAppStore.getState().cancelPlan({ planId: plan.id });
      }
    },
    isActive: isPlanWaiting,
    isBase: false,
  });
  const pick = useCallback(
    (optionIndex: number) =>
      (event: KeyboardEvent): boolean => {
        if (openChoiceTurnId === null || event.isComposing || isTypingTarget(event.target)) {
          return false;
        }
        const state = useAppStore.getState();
        if (keyOwnerOf({ state }) !== 'fido') {
          return false;
        }
        void state.pickTurnChoice({ turnId: openChoiceTurnId, optionIndex, ports });
        return true;
      },
    [openChoiceTurnId, ports],
  );
  const isChoiceActive = !isPlanWaiting && openChoiceTurnId !== null;
  useShortcut(PICKS[0][0], pick(PICKS[0][1]), isChoiceActive, DECLINE);
  useShortcut(PICKS[1][0], pick(PICKS[1][1]), isChoiceActive, DECLINE);
  useShortcut(PICKS[2][0], pick(PICKS[2][1]), isChoiceActive, DECLINE);
};
