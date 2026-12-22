import type { ActionRun } from '../../../store/slices/action-runs/types';

type Params = {
  readonly runs: Readonly<Record<string, ActionRun>>;
  readonly scope: string | null;
};

export const scopedRunsOf = ({ runs, scope }: Params): string => {
  if (scope === null) {
    return '';
  }
  const prefix = `${scope}:`;
  return Object.values(runs)
    .filter((run) => run.phase === 'pending' && run.key.startsWith(prefix))
    .map((run) => `${run.key.slice(prefix.length)}@${run.startedAt}`)
    .join('\n');
};
