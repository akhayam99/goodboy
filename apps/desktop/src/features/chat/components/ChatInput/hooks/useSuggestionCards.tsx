import type { ReactNode } from 'react';
import type { Session, SessionId } from '@goodboy/types';
import type { SessionNudge } from '../../../../../store/slices/nudges/state';
import { RightSizeCard } from '../../RightSizeCard';
import { SuggestionRow } from '../../../../suggestions/components/SuggestionRow';
import { useSessionSuggestions } from '../../../../suggestions';
import { usePendingAction } from '../../../../../shared/hooks/usePendingAction';
import type { RightSizePending, RightSizeSuggestion } from './useRightSizeNudge';

const PLAN_READY_KEY = 'plan-ready';

type UseSuggestionCardsArgs = {
  readonly session: Session;
  readonly sessionNudge: SessionNudge | null;
  readonly rightSizePending: RightSizePending | null;
  readonly rightSizeSuggestion: RightSizeSuggestion | null;
  readonly effectiveModel: string;
  readonly onUseSuggested: () => void;
  readonly onKeepCurrent: () => void;
  readonly onChangeModel: () => void;
  readonly dismissSessionNudge: (
    sessionId: SessionId,
    outcome?: 'accepted' | 'dismissed',
  ) => Promise<void>;
  readonly acceptSessionNudgeHandoff: (sessionId: SessionId) => Promise<void>;
};

export const useSuggestionCards = ({
  session,
  sessionNudge,
  rightSizePending,
  rightSizeSuggestion,
  effectiveModel,
  onUseSuggested,
  onKeepCurrent,
  onChangeModel,
  dismissSessionNudge,
  acceptSessionNudgeHandoff,
}: UseSuggestionCardsArgs): { readonly key: string; readonly node: ReactNode }[] => {
  const suggestions: { readonly key: string; readonly node: ReactNode }[] = [];
  const sessionSuggestions = useSessionSuggestions({ session, withRebase: false });
  const handoff = usePendingAction({ sessionId: session.id });
  const planReady =
    sessionSuggestions.find((suggestion) => suggestion.kind === 'plan-ready') ?? null;

  if (sessionNudge?.kind === 'plan-ready' && planReady != null) {
    suggestions.push({
      key: 'plan-ready',
      node: (
        <SuggestionRow
          suggestion={planReady}
          size="card"
          actionLabel="Start implementer"
          isBusy={handoff.pendingKeys.has(PLAN_READY_KEY)}
          onAction={() =>
            void handoff.run({
              key: PLAN_READY_KEY,
              failureTitle: "Couldn't start the implementer",
              task: () => acceptSessionNudgeHandoff(session.id),
            })
          }
          onDismiss={() => void dismissSessionNudge(session.id, 'dismissed')}
        />
      ),
    });
  }

  if (rightSizePending !== null && rightSizeSuggestion !== null) {
    suggestions.push({
      key: 'right-size',
      node: (
        <RightSizeCard
          direction={rightSizeSuggestion.direction}
          kind={rightSizeSuggestion.kind}
          costMultiplier={rightSizeSuggestion.costMultiplier}
          currentModel={effectiveModel}
          suggestedModel={rightSizeSuggestion.model}
          onUseSuggested={() => void onUseSuggested()}
          onKeepCurrent={() => void onKeepCurrent()}
          onChangeModel={onChangeModel}
        />
      ),
    });
  }

  return suggestions;
};
