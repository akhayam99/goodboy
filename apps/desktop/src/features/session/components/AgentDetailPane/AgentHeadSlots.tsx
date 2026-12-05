import type { ReactNode } from 'react';
import { HeadSlotPortal } from '../HeadSlotPortal';
import { useReadingClaim } from './useReadingClaim';

type Props = {
  readonly title: ReactNode;
  readonly actions: ReactNode;
};

export const AgentHeadSlots = ({ title, actions }: Props) => {
  useReadingClaim();
  return (
    <HeadSlotPortal slot="meta" isPageHeading>
      <span className="flex min-w-0 items-center gap-3 text-meta text-muted-foreground">
        {title}
        {actions}
      </span>
    </HeadSlotPortal>
  );
};
