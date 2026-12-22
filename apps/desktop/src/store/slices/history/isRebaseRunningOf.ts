import { isHistoryRunActive } from './isHistoryRunActive';
import type { HistoryRun } from './types';

type Params = {
  readonly run: HistoryRun | null;
};

export const isRebaseRunningOf = ({ run }: Params): boolean =>
  run !== null && run.origin === 'rebase' && isHistoryRunActive({ phase: run.phase });
