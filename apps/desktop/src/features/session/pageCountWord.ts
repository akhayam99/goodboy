import { countNoun } from '../../shared/utils/countNoun';
import { needsYouText } from '../../shared/utils/needsYouText';
export type CountedPageId = 'files' | 'runs' | 'artifacts';

export type PageCountFacts = {
  readonly changedFiles: number;
  readonly runs: number;
  readonly runningRuns: number;
  readonly waitingRuns: number;
  readonly artifacts: number;
};

const RUNNING_SUFFIX = ' running';

type RunningParams = {
  readonly running: number;
  readonly waiting: number;
};

const runningOr = ({ running, waiting }: RunningParams): string | null => {
  if (waiting > 0) {
    return needsYouText({ count: waiting, unit: 'runs' });
  }
  return running > 0 ? `${running}${RUNNING_SUFFIX}` : null;
};

const COUNT_WORD: Readonly<Record<CountedPageId, (facts: PageCountFacts) => string | null>> = {
  files: (facts) =>
    facts.changedFiles > 0 ? countNoun({ count: facts.changedFiles, one: 'file' }) : null,
  runs: (facts) => runningOr({ running: facts.runningRuns, waiting: facts.waitingRuns }),
  artifacts: (facts) =>
    facts.artifacts > 0 ? countNoun({ count: facts.artifacts, one: 'artifact' }) : null,
};

type WordParams = {
  readonly page: CountedPageId;
  readonly facts: PageCountFacts;
};

export const pageCountWordOf = ({ page, facts }: WordParams): string | null =>
  COUNT_WORD[page](facts);
