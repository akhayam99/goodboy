import type { BrowserStep } from '@goodboy/types';
import { formatInteger } from '../../../shared/utils/formatInteger';
import { cutInMiddleOf } from './cutInMiddleOf';
import { isUnsureStepOf } from './isUnsureStepOf';
import { stepActOf, type StepForm } from './stepActOf';
import { stepFailureOf } from './stepFailureOf';
import { stepNameOf } from './stepNameOf';
import { stillTextOf } from './stillTextOf';

type Params = {
  readonly step: BrowserStep;
  readonly isWhole: boolean;
};

type FormParams = {
  readonly form: StepForm;
};

type StepParams = Pick<Params, 'step'>;

const amountOf = ({ step }: StepParams): string => {
  if (step.what !== 'type') {
    return '';
  }
  if (step.lines !== null && step.lines > 1) {
    return `, ${formatInteger(step.lines)} lines`;
  }
  if (step.characters === null) {
    return '';
  }
  return `, ${formatInteger(step.characters)} ${step.characters === 1 ? 'character' : 'characters'}`;
};

export const overStepTextOf = ({ step, isWhole }: Params): string => {
  const act = ({ form }: FormParams): string => stepActOf({ act: step, form, isWhole });
  const full = stepNameOf({ what: step.what, label: step.label });
  const name = isWhole ? full : cutInMiddleOf({ text: full });
  const pastOf = (): string => {
    const past = act({ form: 'past' });
    return `${past.charAt(0).toUpperCase()}${past.slice(1)}${amountOf({ step })}`;
  };
  switch (step.outcome) {
    case 'done':
      return step.reason === 'nothingNew' ? stillTextOf({ step }) : pastOf();
    case 'failed': {
      if (isUnsureStepOf({ step })) {
        return step.reason === 'stillUploading'
          ? `${pastOf()}, still uploading`
          : `${pastOf()}, the page didn't answer`;
      }
      const { what, reason, files } = step;
      const why =
        reason === null ? '' : `, ${stepFailureOf({ what, reason, fileCount: files.length })}`;
      return `Couldn't ${act({ form: 'base' })}${why}`;
    }
    case 'refused':
      return `You said no to ${step.what === 'click' ? name : act({ form: 'present' })}`;
    case 'ended':
      return `Stopped while ${act({ form: 'present' })}`;
    default: {
      const exhaustive: never = step.outcome;
      return exhaustive;
    }
  }
};
