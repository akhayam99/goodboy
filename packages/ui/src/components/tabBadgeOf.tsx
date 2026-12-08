import type { ReactNode } from 'react';
import { MutedCount } from './MutedCount';

type BadgeParams = {
  readonly badge: ReactNode;
};

export const tabBadgeOf = ({ badge }: BadgeParams): ReactNode => {
  if (badge === null || badge === undefined || badge === false || badge === '' || badge === '0') {
    return null;
  }
  if (typeof badge === 'number') {
    return <MutedCount count={badge} />;
  }
  if (typeof badge === 'string') {
    return (
      <span data-muted-count="" className="shrink-0 tabular-nums text-faint-foreground">
        {badge}
      </span>
    );
  }
  return badge;
};
