import { Check, MessageSquare } from '@goodboy/ui/icons';
import { Button, Chip, ICON_SIZE } from '@goodboy/ui';
import { PLAN_REVISING_REASON } from '../../../plans/planRevising';
import { AUTO_PLAN_APPROVE_LABEL } from '../autoPlanApproveLabel';
import type { AutoPlanApprovalModel } from '../useAutoPlanApproval';

type Props = {
  readonly model: AutoPlanApprovalModel;
};

const REVISING_APPROVE_TITLE = 'Approve this version as it is and stop the update';

export const AutoPlanToolbar = ({ model }: Props) => {
  const blockedReason =
    model.blockedReason ?? (model.approval.state === 'revising' ? PLAN_REVISING_REASON : null);
  const isBlocked = blockedReason !== null;
  return (
    <div data-testid="auto-plan-toolbar" className="@container flex min-w-0 items-center gap-2">
      <Chip kind="state" tone={model.approval.tone} label={model.approval.word} />
      <span className="shrink-0 text-meta tabular-nums text-muted-foreground">
        v{model.shownVersion}
      </span>
      <span aria-hidden className="min-w-0 flex-1" />
      {model.isToldFailed ? (
        <>
          <span className="min-w-0 truncate text-meta text-muted-foreground">
            Approved. Couldn&apos;t send it to the Lead.
          </span>
          <Button
            size="sm"
            disabled={model.isBusy}
            isBusy={model.isBusy}
            busyLabel="Sending"
            onClick={() => void model.tellAuto()}
          >
            Resend approval
          </Button>
        </>
      ) : null}
      {model.approval.state === 'approved' ||
      model.approval.state === 'not_needed' ||
      model.approval.state === 'used' ||
      model.approval.state === 'superseded' ? null : (
        <>
          <Button
            variant="ghost"
            size="sm"
            disabled={isBlocked}
            title={blockedReason ?? undefined}
            onClick={model.askForChanges}
          >
            <MessageSquare size={ICON_SIZE.control} aria-hidden />
            Ask for changes
          </Button>
          <Button
            size="sm"
            disabled={model.approveBlockedReason !== null || model.isBusy}
            isBusy={model.isBusy}
            busyLabel="Approving"
            title={
              model.approveBlockedReason ??
              (model.approval.state === 'revising' ? REVISING_APPROVE_TITLE : undefined)
            }
            onClick={() => void model.approve()}
          >
            <Check size={ICON_SIZE.control} aria-hidden />
            {AUTO_PLAN_APPROVE_LABEL}
          </Button>
        </>
      )}
    </div>
  );
};
