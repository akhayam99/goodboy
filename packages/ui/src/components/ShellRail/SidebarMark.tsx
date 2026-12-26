import { countTextOf } from '../../countTextOf';
import { ICON_SIZE } from '../../iconSize';
import { CountBadge } from '../CountBadge';
import { StatusDot } from '../StatusDot';
import type { ShellRailMark } from './shellRailMark';

type Props = {
  readonly mark: ShellRailMark | null;
};

export const SidebarMark = ({ mark }: Props) => {
  if (mark === null) {
    return null;
  }
  if (mark.kind === 'count') {
    if (mark.count <= 0) {
      return null;
    }
    const tone = mark.tone ?? 'warning';
    const Icon = mark.icon;
    if (Icon !== undefined) {
      return (
        <span
          aria-hidden
          data-count-badge={tone}
          data-count-chip=""
          className="inline-flex h-5 shrink-0 items-center gap-0.5 rounded-md border border-border-soft px-1 text-chip tabular-nums text-muted-foreground"
        >
          <StatusDot tone="unread" size="sm" />
          <Icon size={ICON_SIZE.row} aria-hidden />
          {countTextOf({ count: mark.count })}
        </span>
      );
    }
    return (
      <CountBadge
        count={mark.count}
        tone={tone}
        isAnnounced={false}
        className="text-meta text-faint-foreground"
      />
    );
  }
  if (mark.kind === 'dot') {
    return <StatusDot tone={mark.tone ?? 'unread'} size="sm" className="shrink-0" />;
  }
  if (mark.percent === null) {
    return null;
  }
  return (
    <span data-slot="rail-ring" className="shrink-0 text-chip tabular-nums">
      {mark.percent}%
    </span>
  );
};
