import { Skeleton } from '../Skeleton';
import type { MenuEntry } from './menuTypes';

type StaticEntry = Extract<MenuEntry, { readonly kind: 'skeleton' | 'header' }>;

type Props = {
  readonly entry: StaticEntry;
};

export const MenuStaticEntry = ({ entry }: Props) => {
  if (entry.kind === 'skeleton') {
    return (
      <div role="presentation" aria-hidden className="flex items-center px-2 py-2">
        <Skeleton className="h-5 w-28" />
      </div>
    );
  }
  return (
    <div role="presentation" className="truncate px-2 pt-2 pb-0.5 text-meta text-faint-foreground">
      {entry.label}
    </div>
  );
};
