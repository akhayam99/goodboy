import type { ReactNode, RefObject } from 'react';
import { cn } from '@goodboy/ui';

export type DetailsSectionAnchor = {
  readonly ref: RefObject<HTMLElement | null>;
  readonly isHighlighted: boolean;
};

type Props = {
  readonly label: string;
  readonly help?: string;
  readonly htmlFor?: string;
  readonly anchor?: string;
  readonly anchorState?: DetailsSectionAnchor;
  readonly children: ReactNode;
};

export const DetailsSection = ({ label, help, htmlFor, anchor, anchorState, children }: Props) => (
  <section
    ref={anchorState?.ref}
    data-anchor={anchor}
    data-highlighted={anchorState?.isHighlighted === true ? '' : undefined}
    className={cn(
      'flex min-w-0 flex-col gap-tight rounded-lg',
      anchorState?.isHighlighted === true && 'bg-selected',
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
