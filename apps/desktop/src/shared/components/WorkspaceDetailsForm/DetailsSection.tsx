import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';
import { useSettingRowAnchor } from '../../../features/settings/settingRowAnchor';

type Props = {
  readonly label: string;
  readonly help?: string;
  readonly htmlFor?: string;
  readonly anchor?: string;
  readonly children: ReactNode;
};

export const DetailsSection = ({ label, help, htmlFor, anchor, children }: Props) => {
  const rowAnchor = useSettingRowAnchor({ rowKey: anchor ?? '' });
  return (
    <section
      ref={rowAnchor.ref}
      data-anchor={anchor}
      data-highlighted={rowAnchor.isHighlighted ? '' : undefined}
      className={cn(
        'flex min-w-0 flex-col gap-tight rounded-lg',
        rowAnchor.isHighlighted && 'bg-selected',
      )}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <h2 className="text-meta text-muted-foreground">
          {htmlFor === undefined ? label : <label htmlFor={htmlFor}>{label}</label>}
        </h2>
        {help === undefined ? null : <p className="text-meta text-faint-foreground">{help}</p>}
      </div>
      {children}
    </section>
  );
};
