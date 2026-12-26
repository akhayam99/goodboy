import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';
import { useSettingRowAnchor } from '../../hooks/useSettingRowAnchor';

type Props = {
  readonly rowKey: string;
  readonly children: ReactNode;
};

export const SettingAnchor = ({ rowKey, children }: Props) => {
  const anchor = useSettingRowAnchor({ rowKey });
  return (
    <div
      ref={anchor.ref}
      data-anchor={rowKey}
      data-highlighted={anchor.isHighlighted ? '' : undefined}
      className={cn('min-w-0 rounded-md', anchor.isHighlighted && 'bg-selected')}
    >
      {children}
    </div>
  );
};
