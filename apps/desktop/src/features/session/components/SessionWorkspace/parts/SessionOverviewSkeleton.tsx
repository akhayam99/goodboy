import { PageSkeleton, PANE_RHYTHM, ScrollFade, Skeleton, SkeletonText } from '@goodboy/ui';

const FRESH_BLOCKS: ReadonlyArray<number> = [2];
const WORKED_BLOCKS: ReadonlyArray<number> = [2, 1];

type Props = {
  readonly isFreshLayout: boolean;
};

export const SessionOverviewSkeleton = ({ isFreshLayout }: Props) => {
  const blocks = isFreshLayout ? FRESH_BLOCKS : WORKED_BLOCKS;
  return (
    <ScrollFade className="h-full" fadeSize={24}>
      <PageSkeleton page="overview" label="Loading session overview">
        <div className={PANE_RHYTHM.stack}>
          <div className="flex flex-col gap-default">
            <Skeleton className="h-6 w-2/5 rounded-md" />
            <SkeletonText lines={1} />
          </div>

          <div data-central-column-skeleton="" className={PANE_RHYTHM.stack}>
            {blocks.map((rows, block) => (
              <div key={block} data-skeleton-block="" className="flex min-w-0 flex-col gap-tight">
                <span className="flex h-7 items-center">
                  <Skeleton className="h-3 w-24 rounded-sm" />
                </span>
                <div className="flex min-w-0 flex-col gap-default rounded-lg bg-subtle p-default">
                  {Array.from({ length: rows }, (_, row) => (
                    <div key={row} className="flex min-w-0 flex-col gap-tight">
                      <Skeleton className="h-4 w-2/5" />
                      <Skeleton className="h-3 w-3/4 rounded-sm" />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </PageSkeleton>
    </ScrollFade>
  );
};
