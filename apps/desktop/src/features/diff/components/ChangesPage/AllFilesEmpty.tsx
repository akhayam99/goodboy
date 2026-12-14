import { EmptyState } from '@goodboy/ui';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../shared/components/conceptIcons';

type Props = {
  readonly baseBranch: string | null;
};

export const AllFilesEmpty = ({ baseBranch }: Props) => (
  <div className="flex min-h-0 flex-1 flex-col items-start">
    <EmptyState
      size="page"
      tone={CONCEPT_TONE.diff}
      icon={CONCEPT_ICONS.diff}
      title={`No changes against ${baseBranch ?? 'its base branch'}`}
      description="Pick a file in the list to read it."
    />
  </div>
);
