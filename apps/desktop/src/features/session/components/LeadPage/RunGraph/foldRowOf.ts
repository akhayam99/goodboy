import type { SpineRowData } from '@goodboy/ui/run-spine';
import type { RunGraph, RunGraphFold } from '../../../../auto/graph/runGraphTypes';
import { countWordOf } from './countWordOf';
import { foldTitleOf } from './foldTitleOf';

type Params = {
  readonly fold: RunGraphFold;
  readonly graph: RunGraph;
};

export const foldRowOf = ({ fold, graph }: Params): SpineRowData => {
  const files = fold.rowKeys.reduce(
    (total, key) => total + (graph.rowByKey.get(key)?.story.made.changedFileCount ?? 0),
    0,
  );
  const made = [
    files > 0 ? countWordOf({ count: files, noun: 'file' }) : null,
    fold.reportCount > 0 ? countWordOf({ count: fold.reportCount, noun: 'report' }) : null,
  ].filter((part) => part !== null);
  return {
    id: fold.key,
    lane: 0,
    parentId: null,
    state: 'done',
    isSettled: true,
    number: '',
    stateWord: 'Closed',
    title: foldTitleOf({ fold }),
    model: made.length === 0 ? null : made.join(' · '),
    time: null,
    glyph: null,
    provider: null,
    action: null,
    story: null,
  };
};
