import { useMemo, type ReactNode } from 'react';
import { ChevronUp } from '@goodboy/ui/icons';
import {
  BUSY_MARKED,
  Button,
  HeaderActions,
  ICON_SIZE,
  PaneTitleRow,
  Tooltip,
  TruncatedText,
} from '@goodboy/ui';
import { MiddleText } from '../../../../shared/components/MiddleText';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { actionButtonStateOf } from '../../../actions/actionButtonStateOf';
import type { BranchControls } from '../../hooks/useBranchControls';
import { branchShownIdsOf, type BranchPrimary } from '../../branchPrimary';
import { BranchOverflow } from './BranchOverflow';

type Props = {
  readonly title: string;
  readonly isPath?: boolean;
  readonly controls: BranchControls;
  readonly isPushBusy: boolean;
  readonly isPrimaryYielding: boolean;
  readonly isStepHidden?: boolean;
  readonly line?: ReactNode;
};

const FILE_NAME = /[^/]*$/;

type ButtonParams = {
  readonly action: BranchPrimary;
  readonly slot: 'primary' | 'secondary';
  readonly variant: 'primary' | 'secondary';
};

export const BranchHeader = ({
  title,
  isPath = false,
  controls,
  isPushBusy,
  isPrimaryYielding,
  isStepHidden = false,
  line = null,
}: Props) => {
  const primary = isStepHidden ? null : controls.primary;
  const secondary = isStepHidden ? null : controls.secondary;

  const buttonOf = ({ action, slot, variant }: ButtonParams) => {
    const rebaseWork = action.actionId === 'diff.rebase' ? controls.rebaseWork : null;
    const state = actionButtonStateOf({
      controls: rebaseWork === null ? controls.controlsOf(action) : null,
      actionId: action.actionId,
      label: rebaseWork?.label ?? action.label,
      pendingLabel: action.pendingLabel,
      isBusy: action.isBusy || isPushBusy || rebaseWork !== null,
    });
    const tip = action.blockedReason ?? action.note;
    const look = actionButtonLookOf({
      verb: action.actionId,
      variant,
    });
    const button = (
      <Button
        size="sm"
        variant={look.variant}
        intent={look.intent}
        data-branch-primary={slot === 'primary' ? action.actionId : undefined}
        data-branch-secondary={slot === 'secondary' ? action.actionId : undefined}
        disabled={action.blockedReason !== null}
        aria-expanded={action.isExpanded ?? undefined}
        isBusy={state.isBusy}
        className={state.isPending ? BUSY_MARKED : undefined}
        busyLabel={state.label}
        onClick={() => controls.press(action)}
      >
        <action.icon size={ICON_SIZE.control} aria-hidden />
        {action.label}
        {action.isExpanded === true && <ChevronUp size={ICON_SIZE.control} aria-hidden />}
      </Button>
    );
    return tip === null ? (
      button
    ) : (
      <Tooltip content={tip} anchorClassName="shrink-0">
        <span className="inline-flex">{button}</span>
      </Tooltip>
    );
  };

  const { step } = controls;
  const shownIds = useMemo(
    () => branchShownIdsOf({ primary, secondary, step }),
    [primary, secondary, step],
  );
  const isYielding =
    isPrimaryYielding ||
    controls.diffControls.confirming !== null ||
    controls.pullRequestControls.confirming !== null ||
    controls.sessionControls.confirming !== null;
  const primaryVariant = isYielding ? 'secondary' : 'primary';
  return (
    <PaneTitleRow
      title={
        <TruncatedText as="span" tooltip={title}>
          {isPath ? <MiddleText value={title} tail={FILE_NAME} /> : title}
        </TruncatedText>
      }
      meta={line}
      actions={
        <HeaderActions
          secondary={
            secondary === null
              ? null
              : buttonOf({ action: secondary, slot: 'secondary', variant: 'secondary' })
          }
          primary={
            primary === null
              ? null
              : buttonOf({ action: primary, slot: 'primary', variant: primaryVariant })
          }
          overflow={
            <BranchOverflow
              diffControls={controls.diffControls}
              pullRequestControls={controls.pullRequestControls}
              shownIds={shownIds}
              isRebaseStopOpen={controls.hasOpenRebaseStop}
              onPush={controls.pushFromMenu}
            />
          }
        />
      }
    />
  );
};
