import { useEffect, useMemo, useRef } from 'react';
import {
  Button,
  FLOATING_SURFACE,
  ICON_SIZE,
  SelectionBar,
  SelectionConfirm,
  cn,
  type SelectionVerb,
} from '@goodboy/ui';
import type { SelectionBarPlacement } from '@goodboy/ui';

import type { ActionControls } from '../../features/actions/useActionControls';

type Props = {
  readonly controls: ActionControls;
  readonly verbIds: ReadonlyArray<string>;
  readonly count: number;
  readonly total: number;
  readonly onClear: () => void;
  readonly onSelectAll: () => void;
  readonly onDone?: () => void;
  readonly onFocusReturn?: () => void;
  readonly placement?: SelectionBarPlacement;
  readonly hint?: string;
  readonly onHeightChange?: (height: number) => void;
  readonly className?: string;
};

export const ObjectSelectionBar = ({
  controls,
  verbIds,
  count,
  total,
  onClear,
  onSelectAll,
  onDone,
  onFocusReturn,
  placement,
  hint,
  onHeightChange,
  className,
}: Props) => {
  const { actions, heldId, pendingId, confirming, failure } = controls;
  const wasPending = useRef(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const hasFailed = failure !== null;

  useEffect(() => {
    const isPending = heldId !== null;
    if (wasPending.current && !isPending && !hasFailed) {
      doneRef.current?.();
    }
    wasPending.current = isPending;
  }, [hasFailed, heldId]);

  const verbs = useMemo(
    () =>
      verbIds.flatMap((id): ReadonlyArray<SelectionVerb> => {
        const action = actions.find((candidate) => candidate.id === id);
        if (action === undefined) {
          return [];
        }
        const Icon = action.icon;
        return [
          {
            id: action.id,
            label: action.shortLabel,
            ariaLabel: action.ariaLabel ?? action.label,
            title: action.blockedReason ?? action.label,
            icon: <Icon size={ICON_SIZE.row} aria-hidden />,
            tone: action.confirm?.role === 'danger' ? 'danger' : 'neutral',
            isBusy: pendingId === action.id,
            isDisabled: action.blockedReason !== null || (pendingId !== null && pendingId !== id),
            onRun: () => controls.trigger({ actionId: action.id }),
          },
        ];
      }),
    [actions, controls, pendingId, verbIds],
  );

  const confirmAction = confirming?.confirm ?? null;
  const alt =
    confirmAction?.altActionId === undefined
      ? undefined
      : actions.find((candidate) => candidate.id === confirmAction.altActionId);
  const Icon = confirming?.icon;

  const confirmNode =
    confirming === null || confirmAction === null || Icon === undefined ? null : (
      <SelectionConfirm
        role={confirmAction.role}
        icon={<Icon size={ICON_SIZE.row} aria-hidden />}
        title={confirmAction.title}
        {...(confirmAction.goes === undefined && { description: confirmAction.description })}
        {...(confirmAction.goes !== undefined && { goes: confirmAction.goes })}
        {...(confirmAction.stays !== undefined && { stays: confirmAction.stays })}
        {...(confirmAction.items !== undefined && { items: confirmAction.items })}
        confirmLabel={confirmAction.confirmLabel}
        isBusy={pendingId === confirming.id}
        onConfirm={controls.confirm}
        onCancel={controls.cancel}
        {...(alt !== undefined && {
          altAction: {
            label: confirmAction.altLabel ?? `${alt.shortLabel} instead`,
            onClick: () => void controls.confirm({ insteadId: alt.id }),
          },
        })}
      />
    );

  const note =
    failure === null || count === 0 ? null : (
      <div
        role="alert"
        className={cn(
          FLOATING_SURFACE,
          'flex max-w-sm items-center gap-2 border-danger px-3 py-2 text-meta text-danger',
        )}
      >
        <span className="min-w-0 flex-1">{failure.message}</span>
        <Button variant="ghost" size="sm" onClick={controls.retry}>
          Retry
        </Button>
      </div>
    );

  return (
    <SelectionBar
      count={count}
      total={total}
      verbs={verbs}
      onClear={onClear}
      onSelectAll={onSelectAll}
      confirm={confirmNode}
      onDismissConfirm={controls.cancel}
      note={note}
      hint={hint}
      clearShortcut="selection.clear"
      selectAllShortcut="selection.all"
      onFocusReturn={onFocusReturn}
      onHeightChange={onHeightChange}
      placement={placement}
      className={className}
    />
  );
};
