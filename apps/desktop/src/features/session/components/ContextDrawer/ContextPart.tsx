import type { ReactNode } from 'react';
import { SectionLabel, cn } from '@goodboy/ui';
import type { ContextPartKey } from './contextPartKeyOf';

type Props = {
  readonly part: ContextPartKey;
  readonly title: string;
  readonly region?: string;
  readonly count?: number;
  readonly notFor: string | null;
  readonly menu?: ReactNode;
  readonly children: ReactNode;
};

const SECTION_OF: Readonly<Partial<Record<ContextPartKey, string>>> = { where: 'summary' };

const PALE = '[&_*]:text-faint-foreground!';

export const ContextPart = ({
  part,
  title,
  region = title,
  count,
  notFor,
  menu,
  children,
}: Props) => {
  const isPale = notFor !== null;
  return (
    <section
      aria-label={region}
      data-context-section={SECTION_OF[part] ?? part}
      data-context-sent={isPale ? 'false' : 'true'}
      className="grid min-w-0 scroll-mt-3 grid-cols-1 gap-x-inset gap-y-1 @3xl/context:grid-cols-[148px_minmax(0,1fr)]"
    >
      <div className="flex min-w-0 flex-col">
        <div className="flex h-5 min-w-0 items-center gap-tight">
          <span className={cn('flex min-w-0', isPale && PALE)}>
            <SectionLabel
              label={title}
              headingLevel={2}
              {...(count !== undefined && count > 1 && { count })}
            />
          </span>
          {menu ?? null}
        </div>
        {isPale ? (
          <span className="text-meta text-muted-foreground">{`Not for ${notFor}`}</span>
        ) : null}
      </div>
      <div className={cn('flex min-w-0 flex-col gap-tight', isPale && PALE)}>{children}</div>
    </section>
  );
};
