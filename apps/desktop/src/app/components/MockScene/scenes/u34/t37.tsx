import { MergeBoxSkeleton } from '../../../../../features/branch/components/PullRequestTab/MergeBox/MergeBoxSkeleton';
import { PullRequestActivitySkeleton } from '../../../../../features/branch/components/PullRequestTab/PullRequestActivitySkeleton';

export const U34_T37_SCENES = {
  'u34-t37-pr-page-loading': () => (
    <div className="flex h-screen w-full flex-col gap-6 bg-background p-6">
      <section
        aria-label="What to do"
        aria-busy="true"
        className="flex min-w-0 flex-col rounded-lg border border-border-soft bg-subtle p-1"
      >
        <MergeBoxSkeleton />
      </section>
      <div className="max-w-prose">
        <PullRequestActivitySkeleton label="Reading the activity" />
      </div>
    </div>
  ),
};
