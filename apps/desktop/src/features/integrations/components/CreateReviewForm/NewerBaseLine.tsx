import type { WorktreeStatus } from '@goodboy/types';
import { distanceBehind } from '../../../../shared/lib/gitStatus';
import { countNoun } from '../../../../shared/utils/countNoun';
import { useRebasePrediction } from '../../../history/useRebasePrediction';

type Props = {
  readonly worktreePath: string;
  readonly base: string;
  readonly status: WorktreeStatus | null;
};

export const NewerBaseLine = ({ worktreePath, base, status }: Props) => {
  const newer = status === null ? 0 : (distanceBehind({ distance: status.mainDistance }) ?? 0);
  const prediction = useRebasePrediction({
    worktreePath,
    baseBranch: base === '' ? null : base,
    head: status?.head ?? null,
    isEnabled: newer > 0,
  });
  const isFitting = prediction?.isClean === true && prediction.conflictFiles.length === 0;
  if (newer === 0 || !isFitting) {
    return null;
  }
  return (
    <p className="min-w-0 flex-1 text-meta text-faint-foreground">
      {`${base === '' ? 'The target' : base} has ${countNoun({ count: newer, one: 'newer commit' })}, and yours fit on ${newer === 1 ? 'it' : 'them'}.`}
    </p>
  );
};
