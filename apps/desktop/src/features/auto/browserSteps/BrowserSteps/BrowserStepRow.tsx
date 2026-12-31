import { OptionalTooltip, type Tone } from '@goodboy/ui';
import { overStepTextOf } from '../overStepTextOf';
import { stepActOf } from '../stepActOf';
import type { StepRow } from '../stepRowsOf';
import { BrowserStepFiles } from './BrowserStepFiles';
import { BrowserStepLine } from './BrowserStepLine';

type Props = {
  readonly row: StepRow;
};

type TextParams = Props & {
  readonly isWhole: boolean;
};

const rowWordsOf = ({ row, isWhole }: TextParams): string => {
  if (row.kind === 'over') {
    return overStepTextOf({ step: row.step, isWhole });
  }
  const present = stepActOf({ act: row.now, form: 'present', isWhole });
  return `${present.charAt(0).toUpperCase()}${present.slice(1)}`;
};

const stepToneOf = ({ row }: Props): Tone => {
  if (row.kind === 'now') {
    return 'info';
  }
  if (row.step.reason === 'stillUploading' || row.step.reason === 'nothingNew') {
    return 'warning';
  }
  return row.step.outcome === 'failed' ? 'danger' : 'neutral';
};

export const BrowserStepRow = ({ row }: Props) => {
  const text = rowWordsOf({ row, isWhole: false });
  const whole = rowWordsOf({ row, isWhole: true });
  const files = row.kind === 'over' ? row.step.files : row.now.files;
  return (
    <BrowserStepLine tone={stepToneOf({ row })} isPresent={row.kind === 'now'}>
      <OptionalTooltip content={whole === text ? null : whole}>
        <span className="min-w-0 wrap-anywhere">{text}</span>
      </OptionalTooltip>
      {files.length === 0 ? null : <BrowserStepFiles files={files} />}
    </BrowserStepLine>
  );
};
