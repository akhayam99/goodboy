import type { ReactNode } from 'react';
import type { ActionRun } from '../../../../store/slices/action-runs/types';
import type { ActionControls } from '../../useActionControls';
import { ActionFollowButton } from './ActionFollowButton';
import { ActionRunLine } from '../../../../shared/components/ActionRunLine';

type Props = {
  readonly controls: ActionControls;
  readonly shownIds?: ReadonlyArray<string>;
  readonly showReasons?: boolean;
  readonly toldElsewhereIds?: ReadonlyArray<string>;
  readonly failureActions?: ReactNode;
  readonly failureHint?: ReactNode;
  readonly failureDetail?: ReactNode;
  readonly canRetry?: boolean;
};

type PendingWordParams = Pick<Props, 'controls' | 'shownIds'>;

type LineParams = Pick<Props, 'controls' | 'shownIds' | 'toldElsewhereIds'>;

const failureTitleOf = ({ controls }: Pick<Props, 'controls'>): string => {
  const failure = controls.failure;
  if (failure === null) {
    return '';
  }
  const failed = controls.actions.find((action) => action.id === failure.actionId);
  if (failed !== undefined) {
    return `${failed.label} failed`;
  }
  return failure.actionId.endsWith('push') ? 'Push failed' : "Couldn't finish";
};

const isDoneLineReserved = ({ controls, toldElsewhereIds = [] }: LineParams): boolean =>
  controls.heldId !== null &&
  !toldElsewhereIds.includes(controls.heldId) &&
  controls.actions.some((action) => action.id === controls.heldId && action.doneLabel !== null);

const pendingWordOf = ({ controls, shownIds = [] }: PendingWordParams): string | null => {
  const pending = controls.actions.find((action) => action.id === controls.pendingId);
  if (pending === undefined || pending.slot !== 'menu' || shownIds.includes(pending.id)) {
    return null;
  }
  return pending.pendingLabel ?? pending.label;
};

const lineRunOf = ({
  controls,
  shownIds = [],
  toldElsewhereIds = [],
}: LineParams): Pick<ActionRun, 'phase' | 'message'> | null => {
  if (controls.failure !== null) {
    return { phase: 'failed', message: controls.failure.message };
  }
  if (controls.outcome !== null && !toldElsewhereIds.includes(controls.outcome.actionId)) {
    return { phase: 'done', message: controls.outcome.message };
  }
  if (
    pendingWordOf({ controls, shownIds }) !== null ||
    isDoneLineReserved({ controls, toldElsewhereIds })
  ) {
    return { phase: 'pending', message: null };
  }
  return null;
};

export const ActionStatusLine = ({
  controls,
  shownIds = [],
  showReasons = true,
  toldElsewhereIds = [],
  failureActions = null,
  failureHint = null,
  failureDetail = null,
  canRetry = true,
}: Props) => {
  const visible = showReasons
    ? [...controls.inSlot({ slot: 'primary' }), ...controls.inSlot({ slot: 'secondary' })]
    : [];
  const reasons = [
    ...new Set(
      visible.flatMap((action) => (action.blockedReason === null ? [] : [action.blockedReason])),
    ),
  ].map((reason) => ({
    reason,
    actions: visible.filter((action) => action.blockedReason === reason),
  }));
  const run = lineRunOf({ controls, shownIds, toldElsewhereIds });
  if (reasons.length === 0 && run === null) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-col items-end gap-1 text-meta">
      {reasons.map(({ reason, actions }) => (
        <p key={reason} className="min-w-0 text-right">
          <span className="text-foreground">
            {actions.map((action) => action.shortLabel).join(', ')}
          </span>{' '}
          <span className="text-muted-foreground">{reason}</span>
        </p>
      ))}
      <ActionRunLine
        run={run}
        failureTitle={failureTitleOf({ controls })}
        onRetry={controls.retry}
        onDismiss={run?.phase === 'failed' ? controls.dismissFailure : controls.dismissOutcome}
        doneActions={
          controls.outcome?.place === undefined ? null : (
            <ActionFollowButton place={controls.outcome.place} />
          )
        }
        failureActions={failureActions}
        failureHint={failureHint}
        failureDetail={failureDetail}
        canRetry={canRetry}
        isReservingDone
        pendingWord={pendingWordOf({ controls, shownIds })}
        pendingSeconds={controls.pendingSeconds}
      />
    </div>
  );
};
