import type { ReactNode } from 'react';
import { Eyebrow } from '../Eyebrow';

type Props = {
  readonly label: string;
  readonly children: ReactNode;
};

export const SidebarSection = ({ label, children }: Props) => (
  <div
    role="group"
    aria-label={label}
    data-sidebar-section={label}
    className="flex flex-col gap-0.5"
  >
    <div className="px-2 pb-1 pt-2">
      <Eyebrow label={label} muted />
    </div>
    {children}
  </div>
);
