import { Button } from '@goodboy/ui';
import type { RepoStatusRow } from '../../hooks/useRepoStatus';

type Props = {
  readonly name: string;
  readonly row: RepoStatusRow;
  readonly isChecking: boolean;
  readonly onPull: () => void;
  readonly onRetry: () => void;
};

export const RepoStateAction = ({ name, row, isChecking, onPull, onRetry }: Props) => {
  const { base, facts } = row;
  if (facts.isPullable || facts.isPulling) {
    return (
      <Button
        size="xs"
        variant="secondary"
        isBusy={facts.isPulling}
        busyLabel="Pulling"
        aria-label={`Pull ${base ?? 'the base branch'} in ${name}`}
        onClick={onPull}
      >
        Pull
      </Button>
    );
  }
  if (facts.isFailed) {
    return (
      <Button
        size="xs"
        variant="secondary"
        isBusy={isChecking}
        aria-label={`Retry the check of ${name}`}
        onClick={onRetry}
      >
        Retry
      </Button>
    );
  }
  return null;
};
