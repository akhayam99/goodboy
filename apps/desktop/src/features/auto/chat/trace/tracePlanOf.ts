import { isLeadPlanOwner, leadPlanDroppedOf, type LeadPlanDropped } from '@goodboy/core/auto';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { traceStepOfLabel } from './traceStepOfLabel';
import type { TraceStep } from './traceTypes';

export type TracePlan = Readonly<{
  revision: number;
  createdAt: number;
  steps: ReadonlyArray<Readonly<{ step: TraceStep; title: string }>>;
  dropped: ReadonlyArray<LeadPlanDropped>;
}>;

type Params = {
  readonly view: AutoTreeView;
};

const STEP_LINE_RE = /^- (\d{1,3}[a-z]?) (.+?): /;
const DROPPED_HEADING = '## Dropped';

export const tracePlanOf = ({ view }: Params): TracePlan | null => {
  const row = view.artifacts
    .filter(
      (candidate) =>
        candidate.artifact.kind === 'plan' &&
        candidate.status === 'active' &&
        isLeadPlanOwner({ ownerDelegationId: candidate.artifact.ownerDelegationId }),
    )
    .sort((first, second) => second.artifact.createdAt - first.artifact.createdAt)[0];
  if (row === undefined) {
    return null;
  }
  const lines = row.sourceText.split('\n');
  const droppedAt = lines.indexOf(DROPPED_HEADING);
  const steps = (droppedAt < 0 ? lines : lines.slice(0, droppedAt)).flatMap((line) => {
    const match = STEP_LINE_RE.exec(line);
    const step = match === null ? null : traceStepOfLabel({ label: match[1] ?? '' });
    return match === null || step === null ? [] : [{ step, title: match[2] ?? '' }];
  });
  return {
    revision: row.revision,
    createdAt: row.artifact.createdAt,
    steps,
    dropped: leadPlanDroppedOf({ sourceText: row.sourceText }),
  };
};
