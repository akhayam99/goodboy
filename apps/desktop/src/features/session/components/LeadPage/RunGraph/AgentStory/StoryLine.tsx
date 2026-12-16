import type { ReactNode } from 'react';

type Props = {
  readonly label: string;
  readonly children: ReactNode;
};

export const StoryLine = ({ label, children }: Props) => (
  <div data-story-line={label} className="grid grid-cols-[76px_minmax(0,1fr)] gap-x-default">
    <span className="text-meta text-faint-foreground">{label}</span>
    <div className="min-w-0 text-meta text-foreground">{children}</div>
  </div>
);
