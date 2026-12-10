import { ICON_SIZE } from '../../iconSize';
import { Activity } from '../../icons';
import { OptionalTooltip } from '../OptionalTooltip';

export const WeekGridListenedMark = () => (
  <OptionalTooltip content="Heard on this Mac" anchorClassName="shrink-0">
    <span
      role="img"
      aria-label="Heard on this Mac"
      data-week-block-listened=""
      className="flex size-4 shrink-0 items-center justify-center text-muted-foreground"
    >
      <Activity size={ICON_SIZE.row} aria-hidden />
    </span>
  </OptionalTooltip>
);
