import type { PlanWithCount, SessionId } from '@goodboy/types';
import { pluralize } from '../../../../shared/utils/pluralize';
import { useAppStore } from '../../../../store';
import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { ObjectOverflowMenu } from '../../../actions/ObjectOverflowMenu';
import { DecisionAsk } from '../../../decisions/decisionSurfaces';
import { usePlanComments } from '../../../plans/planComments/usePlanComments';
import { planNameOf } from '../planNameOf';

type Props = {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly plan: PlanWithCount;
  readonly version: number;
  readonly isBusy: boolean;
  readonly onApproveAnyway: () => void;
  readonly onRead: () => void;
};

export const PlanCommentsDecision = ({
  id,
  sessionId,
  plan,
  version,
  isBusy,
  onApproveAnyway,
  onRead,
}: Props) => {
  const model = usePlanComments({ sessionId, plan });
  const removeArtifactComment = useAppStore((state) => state.removeArtifactComment);
  const reportError = useAppStore((state) => state.reportError);
  const count = pluralize(model.drafts.length, 'comment');
  const discard = async () => {
    const results = await Promise.allSettled(
      model.drafts.map((draft) => removeArtifactComment({ sessionId, commentId: draft.id })),
    );
    const failed = results.find((result) => result.status === 'rejected');
    if (failed !== undefined) {
      await reportError({
        recovery: CHECK_STATE,
        title: "Couldn't discard the comments",
        error: failed.reason,
        sessionId,
      });
    }
  };
  return (
    <DecisionAsk
      id={id}
      asker="The Lead asks"
      question={`Send your ${count} on ${planNameOf({ version })}?`}
      short="Your comments wait"
      detail="The Planner has not seen them yet."
      main={{
        label: 'Send to planner',
        isBusy: model.isSending,
        isDisabled: !model.guard.canSend,
      }}
      quiet={[{ label: 'Read the plan', onSelect: onRead }]}
      menu={
        <ObjectOverflowMenu
          label="More plan actions"
          size="control"
          target={{
            kind: 'planComments',
            facts: { count, isBusy, onApproveAnyway, onDiscard: () => void discard() },
          }}
        />
      }
      isKeyAllowed
      hasOwnFold
      status={model.guard.reason}
      error={model.sendError}
      onAnswer={() => void model.send()}
    />
  );
};
