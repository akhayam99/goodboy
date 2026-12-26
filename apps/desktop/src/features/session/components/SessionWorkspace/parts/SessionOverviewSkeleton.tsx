import { cn, PageSkeleton, PANE_RHYTHM, ScrollFade, Skeleton } from '@goodboy/ui';

const FRESH_SECTIONS: ReadonlyArray<number> = [2];
const WORKED_SECTIONS: ReadonlyArray<number> = [2, 3, 3];

type Props = {
  readonly isFreshLayout: boolean;
};

export const SessionOverviewSkeleton = ({ isFreshLayout }: Props) => {
  const sections = isFreshLayout ? FRESH_SECTIONS : WORKED_SECTIONS;
  return (
    <ScrollFade className="h-full" fadeSize={24}>
      <PageSkeleton page="overview" label="Loading session overview" hasTitle={false}>
        <div data-central-column-skeleton="" className={cn('pt-tight', PANE_RHYTHM.stack)}>
          {sections.map((rows, section) => (
            <div key={section} data-skeleton-section="" className="flex min-w-0 flex-col gap-1">
              <span className="flex h-7 items-center">
                <Skeleton className="h-3 w-24 rounded-sm" />
              </span>
              {Array.from({ length: rows }, (_, row) => (
                <span
                  key={row}
                  data-skeleton-row=""
                  className="flex h-10 min-w-0 items-center justify-between gap-default"
                >
                  <Skeleton className="h-3 w-2/5 rounded-sm" />
                  <Skeleton className="h-3 w-16 rounded-sm" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </PageSkeleton>
    </ScrollFade>
  );
};
