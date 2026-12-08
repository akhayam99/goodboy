import type { ReactNode } from 'react';
import { CountBadge, ICON_SIZE, cn, tintClasses, type Tone } from '@goodboy/ui';
import type { IconGlyph } from '@goodboy/ui/icons';
import type { HomeWidgetId } from '../grid/homeWidgets';

type Props = {
  readonly id: HomeWidgetId;
  readonly title: string;
  readonly icon: IconGlyph;
  readonly count?: number;
  readonly tone?: Tone;
  readonly isWarm?: boolean;
  readonly aside?: ReactNode;
  readonly footer?: ReactNode;
  readonly children: ReactNode;
};

export const WidgetCard = ({
  id,
  title,
  icon: Icon,
  count = 0,
  tone = 'neutral',
  isWarm = false,
  aside,
  footer,
  children,
}: Props) => (
  <section
    aria-label={title}
    data-home-widget={id}
    className={cn(
      'flex h-full min-h-0 min-w-0 flex-col gap-tight rounded-lg border bg-subtle p-default text-foreground',
      isWarm ? tintClasses('warning').border : 'border-transparent',
    )}
  >
    <header className="flex h-5 min-w-0 shrink-0 items-center gap-tight">
      <Icon size={ICON_SIZE.row} aria-hidden className="shrink-0 text-muted-foreground" />
      <h2 className="min-w-0 truncate text-meta text-muted-foreground">{title}</h2>
      <CountBadge
        count={count}
        tone={tone === 'warning' || tone === 'danger' ? tone : 'neutral'}
        label={`${count} ${title.toLowerCase()}`}
        isAnnounced={false}
      />
      <span aria-hidden className="min-w-0 flex-1" />
      {aside}
      <span aria-hidden data-widget-controls-cell="" className="w-10 shrink-0" />
    </header>
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-tight">{children}</div>
    {footer === undefined ? null : (
      <div className="flex h-5 shrink-0 items-center justify-end text-meta">{footer}</div>
    )}
  </section>
);
