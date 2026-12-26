import { Layers } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';
import type { SpineRowData } from '@goodboy/ui/run-spine';
import { AgentRowHead } from '../../../../auto/chat/AgentRowHead';
import { AgentRowNode } from '../../../../auto/chat/AgentRowNode';
import type { RunGraph, RunGraphFold } from '../../../../auto/graph/runGraphTypes';
import { formatActiveTime } from '../../../../workTreeModel/workTime';
import { FoldCounts } from './FoldCounts';
import { RunRowFacts } from './RunRowFacts';
import { RunRowNews } from './RunRowNews';
import { countWordOf } from './countWordOf';
import { foldCountsOf } from './foldCountsOf';
import { foldRolesOf } from './foldRolesOf';

type Params = {
  readonly fold: RunGraphFold;
  readonly graph: RunGraph;
};

const RING = { fraction: 1, isIndeterminate: false, tone: 'neutral' } as const;

export const foldRowOf = ({ fold, graph }: Params): SpineRowData => {
  const rows = fold.rowKeys.flatMap((key) => graph.rowByKey.get(key) ?? []);
  const counts = foldCountsOf({ rows });
  const name = countWordOf({ count: fold.agentCount, noun: 'agent' });
  const numbers = rows
    .map(({ number }) => number)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const files = rows.reduce((total, row) => total + row.story.made.changedFileCount, 0);
  return {
    id: fold.key,
    lane: 0,
    parentId: null,
    state: 'done',
    isSettled: true,
    number: '',
    stateWord: counts.map(({ text }) => text).join(', '),
    title: `${name}, ${numbers[0] ?? ''} to ${numbers.at(-1) ?? ''}`,
    mark: (
      <AgentRowNode state="stopped" ring={RING}>
        <Layers size={ICON_SIZE.row} aria-hidden />
      </AgentRowNode>
    ),
    head: (
      <AgentRowHead
        name={name}
        task={foldRolesOf({ rows })}
        isTaskFocusable={false}
        time={formatActiveTime({ ms: fold.endedAtMs - fold.startedAtMs })}
      />
    ),
    news: (
      <RunRowNews
        facts={
          <RunRowFacts
            made={{
              changedFileCount: files,
              changedTotals: null,
              pullRequest: null,
              isPushed: false,
              reportCount: fold.reportCount,
            }}
          />
        }
      >
        <FoldCounts counts={counts} />
      </RunRowNews>
    ),
    action: null,
    story: null,
  };
};
