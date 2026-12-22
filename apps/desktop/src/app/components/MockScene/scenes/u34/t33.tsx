import { Eyebrow } from '@goodboy/ui';
import { LevelSkeleton } from '../../../SessionRail/SessionLevel/LevelSkeleton';
import { SessionOverviewSkeleton } from '../../../../../features/session/components/SessionWorkspace/parts/SessionOverviewSkeleton';
import { ColumnSkeleton } from '../../../../../features/workspace/components/StageBoard/StageColumn/ColumnSkeleton';

export const U34_T33_SCENES = {
  'u34-t33-overview-loading': () => (
    <div className="flex h-screen w-full flex-col gap-6 bg-background p-6">
      <Eyebrow label="Session overview" />
      <div className="min-h-0 flex-1">
        <SessionOverviewSkeleton isFreshLayout={false} />
      </div>
    </div>
  ),
  'u34-t34-column-loading': () => (
    <div className="h-screen w-full bg-background p-6">
      <div className="flex w-72 flex-col gap-6">
        <LevelSkeleton />
        <div className="flex flex-col gap-2">
          <Eyebrow label="Archived" />
          <ColumnSkeleton label="Loading sessions" />
        </div>
      </div>
    </div>
  ),
};
