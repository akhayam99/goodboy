import { Button, Tooltip } from '@goodboy/ui';
import { NAMES } from '../../../../../shared/utils/names';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';
import type { BranchPrimary } from '../../../branchPrimary';
import type { BranchDueStep } from '../../../branchStepOf';
import type { BranchControls } from '../../../hooks/useBranchControls';
import { branchVerbStateOf } from '../../../branchVerbStateOf';

export type StepVerbControls = Pick<BranchControls, 'controlsOf' | 'press' | 'rebaseWork'>;

type Props = {
  readonly step: BranchDueStep;
  readonly action: BranchPrimary;
  readonly controls: StepVerbControls;
  readonly target: string | null;
};

const SHORT: Readonly<Partial<Record<BranchDueStep, string>>> = {
  answer: 'Answer',
  apply: 'Apply',
  fixComments: 'Fix',
  fixChecks: 'Fix',
  push: NAMES.push,
  publish: 'Publish',
  resolve: 'Resolve',
};

type NameParams = Pick<Props, 'step' | 'action' | 'target'>;

const verbWordOf = ({ step, action }: NameParams): string =>
  action.actionId === 'pullRequest.askAgain' ? 'Ask again' : (SHORT[step] ?? action.label);

const verbNameOf = ({ step, action, target }: NameParams): string => {
  const short = verbWordOf({ step, action, target });
  if (step === 'fixChecks' && target !== null) {
    return `Fix ${target}`;
  }
  return action.label.includes(short) ? action.label : `${short}: ${action.label}`;
};

export const StepVerb = ({ step, action, controls, target }: Props) => {
  const look = actionButtonLookOf({ verb: action.actionId, variant: 'secondary' });
  const state = branchVerbStateOf({ action, controls });
  const button = (
    <Button
      size="sm"
      variant={look.variant}
      intent={look.intent}
      data-row-verb={action.actionId}
      aria-label={verbNameOf({ step, action, target })}
      disabled={action.blockedReason !== null}
      isBusy={state.isBusy}
      busyLabel={state.label}
      onClick={() => controls.press(action)}
    >
      {verbWordOf({ step, action, target })}
    </Button>
  );
  const tip = action.blockedReason ?? action.note;
  return tip === null ? (
    button
  ) : (
    <Tooltip content={tip} anchorClassName="shrink-0">
      <span className="inline-flex">{button}</span>
    </Tooltip>
  );
};
