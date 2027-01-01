import { ArrowUpRight } from '@goodboy/ui/icons';
import {
  FOCUS_RING,
  ICON_SIZE,
  SelectableRow,
  StatusDot,
  Tooltip,
  cn,
  type Tone,
} from '@goodboy/ui';

type SettingsNavStatus = {
  readonly tone: Tone;
  readonly label: string | null;
};

type Props = {
  readonly label: string;
  readonly isCurrent?: boolean;
  readonly status?: SettingsNavStatus | null;
  readonly hint?: string;
  readonly onClick: () => void;
};

const FOCUS = cn(FOCUS_RING, 'motion-safe:transition-colors');

export const SettingsNavRow = ({
  label,
  isCurrent = false,
  status = null,
  hint,
  onClick,
}: Props) => (
  <SelectableRow
    selected={isCurrent}
    ariaCurrent={isCurrent}
    onClick={onClick}
    className={cn('h-7 items-center gap-2 px-2 text-ui', FOCUS)}
  >
    <span className="min-w-0 flex-1 truncate">{label}</span>
    {hint === undefined ? null : (
      <Tooltip content={hint}>
        <ArrowUpRight size={ICON_SIZE.row} aria-hidden className="text-faint-foreground" />
      </Tooltip>
    )}
    {status === null ? null : (
      <StatusDot
        tone={status.tone}
        size="sm"
        {...(status.label !== null && { ariaLabel: status.label, title: status.label })}
      />
    )}
  </SelectableRow>
);
