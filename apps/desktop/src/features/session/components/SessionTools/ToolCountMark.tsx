import { CountBadge, StatusDot } from '@goodboy/ui';
import type { ToolCount } from './ToolCount';

type Props = {
  readonly count: ToolCount;
};

export const ToolCountMark = ({ count }: Props) => {
  if (count.count > 0) {
    return (
      <CountBadge
        count={count.count}
        tone={count.tone}
        isAnnounced={false}
        testId="tool-count"
        className="pointer-events-none"
      />
    );
  }
  if (count.tone === 'neutral') {
    return null;
  }
  return (
    <span aria-hidden data-testid="tool-warning" data-tone={count.tone} className="flex">
      <StatusDot tone={count.tone} size="sm" />
    </span>
  );
};
