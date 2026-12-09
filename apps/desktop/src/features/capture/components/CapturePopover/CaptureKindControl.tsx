import { Chip, ICON_SIZE } from '@goodboy/ui';
import type { ReminderKind } from '@goodboy/types';
import { captureKindIconOf } from '../../captureKindIconOf';
import { captureKindWordOf } from '../../captureKindWordOf';
import { nextCaptureKindOf } from '../../nextCaptureKindOf';

type Props = {
  readonly kind: ReminderKind;
  readonly onChange: (next: ReminderKind) => void;
};

export const CaptureKindControl = ({ kind, onChange }: Props) => {
  const Icon = captureKindIconOf({ kind });
  const next = nextCaptureKindOf({ kind });
  return (
    <Chip
      as="button"
      tone="neutral"
      kind="reference"
      bordered={false}
      emphasis="subtle"
      icon={<Icon size={ICON_SIZE.control} aria-hidden />}
      label={captureKindWordOf({ kind })}
      title={`Change to ${captureKindWordOf({ kind: next })}`}
      onClick={() => onChange(next)}
      testId="capture-kind"
    />
  );
};
