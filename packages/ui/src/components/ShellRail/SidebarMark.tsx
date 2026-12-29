import { countTextOf } from '../../countTextOf';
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
    if (mark.isUnread !== undefined) {
      return (
        <span
          aria-hidden
          className="flex shrink-0 items-center gap-1 text-meta tabular-nums text-faint-foreground"
        >
          {mark.isUnread ? <StatusDot tone="unread" size="sm" /> : null}
          {countTextOf({ count: mark.count })}
        </span>
      );
    }
    return (
      <CountBadge
        count={mark.count}
        tone={mark.tone ?? 'warning'}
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
