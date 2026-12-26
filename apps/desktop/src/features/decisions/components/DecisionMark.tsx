import { ICON_SIZE, StatusDot } from '@goodboy/ui';
import { Check, X } from '@goodboy/ui/icons';

export type DecisionMarkKind = 'done' | 'declined' | 'waits' | 'reading' | 'gone';

type Props = {
  readonly kind: DecisionMarkKind;
};

export const DecisionMark = ({ kind }: Props) => {
  if (kind === 'done') {
    return <Check size={ICON_SIZE.control} aria-hidden className="text-success" />;
  }
  if (kind === 'declined') {
    return <X size={ICON_SIZE.control} aria-hidden className="text-faint-foreground" />;
  }
  if (kind === 'waits') {
    return <StatusDot tone="warning" size="sm" />;
  }
  return kind === 'reading' ? (
    <StatusDot tone="info" size="sm" pulsing />
  ) : (
    <StatusDot tone="neutral" size="sm" />
  );
};
