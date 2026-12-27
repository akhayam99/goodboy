import type { ModelOutcomes as Outcomes } from '@goodboy/db/model-outcomes';
import { EmptyState, ErrorStrip, SkeletonRows, StudioWidget } from '@goodboy/ui';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../../shared/components/conceptIcons';
import type { ImpactRead } from '../../../hooks/useImpactRead';
import { outcomeCoverageOf } from '../../../utils/outcomeCoverageOf';
import { ModelOutcomesTable } from './ModelOutcomesTable';

type Props = {
  readonly outcomes: ImpactRead<Outcomes>;
};

export const ModelOutcomes = ({ outcomes }: Props) => {
  const { data, error } = outcomes.result;
  const coverage = data === null ? '' : outcomeCoverageOf({ outcomes: data });
  return (
    <StudioWidget label="Results by model">
      <ErrorStrip labels={['job results']} error={error} onRetry={outcomes.retry} />
      {outcomes.isLoading ? <SkeletonRows label="Loading job results" /> : null}
      {data !== null && data.rows.length === 0 ? (
        <EmptyState
          size="section"
          icon={CONCEPT_ICONS.agents}
          tone={CONCEPT_TONE.agents}
          title="No finished jobs in this window"
        />
      ) : null}
      {data !== null && data.rows.length > 0 ? <ModelOutcomesTable rows={data.rows} /> : null}
      {data === null ? null : (
        <div className="flex max-w-prose flex-col gap-tight text-meta text-muted-foreground">
          <p>
            This isn't a ranking. The Lead gives harder jobs to stronger models, so compare models
            only on similar work.
          </p>
          <p>
            Counts jobs the Lead gave to agents that change files. Continued means the agent got
            more instructions after it finished, for a fix or for new work. Did not finish includes
            provider errors, blocked agents and interrupted runs. Costs are estimates.
          </p>
          {coverage === '' ? null : <p>{coverage}</p>}
        </div>
      )}
    </StudioWidget>
  );
};
