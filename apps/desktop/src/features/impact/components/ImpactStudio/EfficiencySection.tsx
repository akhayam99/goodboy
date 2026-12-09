import type { CacheEfficiencyEntry, NudgeOutcomeCount } from '@goodboy/db';
import { ErrorStrip, SectionHeader, StatCard, StatCardsSkeleton } from '@goodboy/ui';
import type { QueryResult } from '../../../../shared/types/queryResult';
import { UNKNOWN_VALUE } from '../../../../shared/utils/unknownValue';
import { failedReadsOf } from '../../../../shared/utils/failedReadsOf';
import { cacheReuseOf, modelTipsOf } from '../../utils/efficiencyFigures';

type Props = {
  readonly cacheEfficiency: QueryResult<ReadonlyArray<CacheEfficiencyEntry>>;
  readonly nudges: QueryResult<ReadonlyArray<NudgeOutcomeCount>>;
  readonly isLoading: boolean;
  readonly onRetry: () => void;
};

export const EfficiencySection = ({ cacheEfficiency, nudges, isLoading, onRetry }: Props) => {
  const cache = cacheEfficiency.data;
  const nudgeData = nudges.data;
  const reuse = cache === null ? null : cacheReuseOf({ entries: cache });
  const tips = nudgeData === null ? null : modelTipsOf({ outcomes: nudgeData });
  const failed = failedReadsOf({
    reads: [
      { label: 'cache reuse', error: cacheEfficiency.error },
      { label: 'model tips', error: nudges.error },
    ],
  });
  return (
    <section className="flex flex-col gap-tight">
      <SectionHeader label="Efficiency" headingLevel={2} />
      <ErrorStrip labels={failed.labels} error={failed.error} onRetry={onRetry} />
      {isLoading && cache === null && nudgeData === null ? (
        <StatCardsSkeleton label="Loading impact metrics" />
      ) : null}
      <div className="grid grid-cols-2 gap-default">
        <StatCard label="Cache reuse" value={reuse === null ? UNKNOWN_VALUE : reuse} />
        <StatCard
          label="Model tips taken"
          value={tips === null || tips.total === 0 ? UNKNOWN_VALUE : tips.taken}
          {...(tips !== null && { hint: tips.hint })}
        />
      </div>
    </section>
  );
};
