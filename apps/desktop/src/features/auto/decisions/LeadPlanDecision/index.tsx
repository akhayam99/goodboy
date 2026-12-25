import { brandId, type ArtifactId, type SessionId } from '@goodboy/types';
import { useAppStore, useSessionPlans } from '../../../../store';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { DecisionAsk, DecisionLine } from '../../../decisions/decisionSurfaces';
import { useDraftPlanComments } from '../../chat/hooks/useDraftPlanComments';
import type { DockPlan } from '../../dockPlanOf';
import { AUTO_PLAN_APPROVE_LABEL } from '../../plan/autoPlanApproveLabel';
import { useAutoPlanApproval } from '../../plan/useAutoPlanApproval';
import type { PlanDiscardAsk } from '../../planDiscardAskOf';
import { PlanStepList } from '../PlanStepList';
import { planNameOf } from '../planNameOf';
import { PlanCommentsDecision } from './PlanCommentsDecision';
import { PlanReadButton } from './PlanReadButton';

type Props = {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly plan: DockPlan;
  readonly discardAsk: PlanDiscardAsk | null;
  readonly isHeld: boolean;
  readonly onOpen: (artifactId: string) => void;
};

const READ_LABEL = 'Read the plan';

export const LeadPlanDecision = ({ id, sessionId, plan, discardAsk, isHeld, onOpen }: Props) => {
  const rawId = plan.row.artifact.artifactId;
  const artifactId = brandId<ArtifactId>({ value: rawId });
  const model = useAutoPlanApproval({ sessionId, artifactId });
  const stored = useSessionPlans(sessionId).find((candidate) => candidate.id === rawId) ?? null;
  const hasUnsentComments = useDraftPlanComments({ sessionId, plan: stored });
  const continueStoppedAgent = useAppStore((state) => state.continueStoppedAgent);
  const pending = usePendingAction({ sessionId });
  const pressed = usePressed();
  const state = model?.approval.state ?? null;
  if (model === null || isHeld) {
    return null;
  }
  const version = plan.version;
  const name = planNameOf({ version });
  const readAct = { label: READ_LABEL, onSelect: () => onOpen(rawId) };
  const readButton = <PlanReadButton title={plan.row.title} onOpen={() => onOpen(rawId)} />;
  const steps = <PlanStepList sessionId={sessionId} artifactId={artifactId} />;

  if (plan.kind === 'reading') {
    return (
      <DecisionLine
        id={id}
        kind="reading"
        text={`Plan ${version} is on hold.`}
        note="The Lead reads your message"
        actions={readButton}
      />
    );
  }
  if (model.isToldFailed) {
    return (
      <DecisionAsk
        id={id}
        asker="The Lead was not told"
        question="Send your approval again?"
        short="Your approval was not sent"
        detail={`You approved ${name}, and the message to the Lead failed.`}
        main={{
          label: 'Resend approval',
          busyLabel: 'Sending',
          isBusy: model.isBusy,
          isDisabled: false,
        }}
        quiet={[readAct]}
        isKeyAllowed
        isAlwaysOpen
        hasOwnFold
        onAnswer={() => void model.tellAuto()}
      />
    );
  }
  if (plan.kind === 'updating') {
    return (
      <DecisionLine
        id={id}
        kind="reading"
        text={`Plan ${version} is on hold.`}
        note={
          plan.by === 'lead'
            ? 'The Lead reads your message'
            : `The Planner works on plan ${version + 1}`
        }
        actions={readButton}
      />
    );
  }
  if (plan.kind === 'failed') {
    const plannerId = plan.planner.childAgentId;
    const isRetrying = pending.pendingKeys.has(plannerId);
    return (
      <DecisionAsk
        id={id}
        asker="The Planner did not finish"
        question={`Plan ${version + 1} failed. Try again?`}
        short={`Plan ${version + 1} failed`}
        detail={plan.reason}
        main={{
          label: `Retry plan ${version + 1}`,
          verb: 'retry',
          isBusy: isRetrying,
          isDisabled: model.isBusy,
        }}
        quiet={[
          {
            label: `Keep plan ${version}`,
            verb: 'keep',
            isBusy: pressed.pressedKey === 'keep',
            isDisabled: model.isBusy || isRetrying,
            onSelect: () =>
              void pressed.press({
                key: 'keep',
                task: () => model.keep({ delegationId: plan.planner.id }),
              }),
          },
          readAct,
        ]}
        isKeyAllowed
        hasOwnFold
        onAnswer={() =>
          void pending.run({
            key: plannerId,
            failureTitle: `Couldn't retry plan ${version + 1}`,
            task: () => continueStoppedAgent({ sessionId, agentId: plannerId }),
          })
        }
      />
    );
  }
  if (plan.kind === 'settled' && state !== 'needs_approval') {
    if (state !== 'approved' && state !== 'used') {
      return null;
    }
    return (
      <DecisionLine
        id={id}
        kind="done"
        text={
          state === 'approved' || plan.row.artifact.approvedRevision !== null
            ? `You approved ${name}`
            : `Plan ${version} is in use`
        }
        actions={readButton}
        body={(stored?.clusters ?? []).length === 0 ? null : steps}
      />
    );
  }
  if (discardAsk !== null && discardAsk.revision === model.version) {
    return (
      <DecisionAsk
        id={id}
        asker="The Lead asks"
        question={`Drop ${name}?`}
        short={`The Lead wants to drop ${name}`}
        detail={discardAsk.reason === '' ? plan.row.title : discardAsk.reason}
        main={{
          label: AUTO_PLAN_APPROVE_LABEL,
          isBusy: pressed.pressedKey === 'approve',
          isDisabled: model.isBusy,
        }}
        quiet={[
          {
            label: `Drop plan ${version}`,
            verb: 'drop plan',
            isBusy: pressed.pressedKey === 'drop',
            isDisabled: model.isBusy,
            onSelect: () => void pressed.press({ key: 'drop', task: model.drop }),
          },
          readAct,
        ]}
        isKeyAllowed={false}
        hasOwnFold
        onAnswer={() => void pressed.press({ key: 'approve', task: model.approve })}
      >
        {steps}
      </DecisionAsk>
    );
  }
  if (stored !== null && hasUnsentComments) {
    return (
      <PlanCommentsDecision
        id={id}
        sessionId={sessionId}
        plan={stored}
        version={version}
        isBusy={model.isBusy}
        onApproveAnyway={() => void model.approve()}
        onRead={() => onOpen(rawId)}
      />
    );
  }
  return (
    <DecisionAsk
      id={id}
      asker="The Lead asks"
      question={`Approve ${name}?`}
      short={version === 1 ? 'The plan waits for you' : `Plan ${version} waits for you`}
      detail={plan.row.title}
      main={{ label: AUTO_PLAN_APPROVE_LABEL, isBusy: model.isBusy, isDisabled: false }}
      quiet={[readAct]}
      isKeyAllowed
      hasOwnFold
      onAnswer={() => void model.approve()}
    >
      {steps}
    </DecisionAsk>
  );
};
