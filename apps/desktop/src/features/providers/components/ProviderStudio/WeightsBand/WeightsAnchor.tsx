import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';
import { useSettingRowAnchor } from '../../../../settings/hooks/useSettingRowAnchor';

type Props = {
  readonly rowKey: string;
  readonly children: ReactNode;
};

export const WeightsAnchor = ({ rowKey, children }: Props) => {
  const anchor = useSettingRowAnchor({ rowKey });
  return (
    <div
      ref={anchor.ref}
      data-anchor={rowKey}
      data-highlighted={anchor.isHighlighted ? '' : undefined}
      className={cn(
        'rounded-lg transition-colors duration-500',
        anchor.isHighlighted && 'bg-selected',
      )}
    >
      {children}
    </div>
  );
};
