import type { Session } from '@goodboy/types';
import { EmptyState, PageColumn } from '@goodboy/ui';
import type { BranchWork as Work } from '../../../branch/branchWorkTab';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { branchGroupShownCountOf } from '../../branchGroupsOf';
import type { BranchWorkView } from '../../hooks/useBranchWork';
import { useMarkBranchWorkLeave } from '../../hooks/useMarkBranchWorkLeave';
import { markBranchWorkReturn } from '../../markBranchWorkReturn';
import { BranchWorkRuns } from './BranchWorkRuns';

type Props = {
  readonly session: Session;
  readonly work: Work<BranchWorkView>;
};

export const BranchWork = ({ session, work }: Props) => {
  const { groupKey, mountPath, runs, questions } = work.view;
  useMarkBranchWorkLeave({ groupKey, mountPath });

  if (groupKey === null || runs === null || branchGroupShownCountOf({ group: runs }) === 0) {
    return (
      <PageColumn width="column" className="flex min-w-0 flex-col pb-5">
        <EmptyState
          size="page"
          icon={CONCEPT_ICONS.workflows}
          title="No runs on this branch yet"
          description="Runs that work on this branch gather on this tab."
        />
      </PageColumn>
    );
  }

  return (
    <PageColumn width="column" className="flex min-w-0 flex-col pb-5">
      <BranchWorkRuns
        session={session}
        group={runs}
        questions={questions}
        onLeave={() => markBranchWorkReturn({ groupKey, mountPath })}
      />
    </PageColumn>
  );
};
