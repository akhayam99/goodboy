import { Eyebrow } from '@goodboy/ui';
import { SessionOverviewSkeleton } from '../../../../../features/session/components/SessionWorkspace/parts/SessionOverviewSkeleton';

export const U34_T33_SCENES = {
  'u34-t33-overview-loading': () => (
    <div className="flex h-screen w-full flex-col gap-6 bg-background p-6">
      <Eyebrow label="Session overview" />
      <div className="min-h-0 flex-1">
        <SessionOverviewSkeleton isFreshLayout={false} />
      </div>
    </div>
  ),
};
