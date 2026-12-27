import { cn } from '@goodboy/ui';
import type { WorkStep } from '../../../work/workTypes';
import { RunAgents } from './RunAgents';
import { RunFoldButton } from './RunFoldButton';
import { RunRings } from './RunRings';
import { hasAgentRow } from './hasAgentRow';
import { isSettledAgent } from './isSettledAgent';
import { runFoldKeys } from './runFoldKeys';
import type { RunPage } from './runPageTypes';

type Props = {
  readonly entryIndex: number;
  readonly step: WorkStep;
  readonly isLive: boolean;
  readonly page: RunPage;
};

export const RunStep = ({ entryIndex, step, isLive, page }: Props) => {
  const { label, title, agents } = step;
  const { settledKeys, storyKey, folds } = page;
  const foldKey = runFoldKeys.step({ index: entryIndex, stepKey: step.key });
  const isEmpty = agents.length === 0;
  const isDone = !isEmpty && agents.every((agent) => isSettledAgent({ agent, settledKeys }));
  const canFold = isLive && isDone;
  const isOpen =
    !canFold || (folds.chosenOf({ key: foldKey }) ?? hasAgentRow({ agents, rowKey: storyKey }));
  const rows = agents.flatMap(({ row, helpers }) => [row, ...helpers.map((helper) => helper.row)]);
  return (
    <section data-run-step={label} aria-label={`Step ${label}, ${title}`} className="min-w-0">
      <div className="flex min-h-7 min-w-0 items-center gap-tight">
        <h3
          className={cn(
            'grid min-w-0 flex-1 grid-cols-[24px_minmax(0,1fr)] gap-x-tight text-meta font-normal',
            isEmpty ? 'text-faint-foreground' : 'text-muted-foreground',
          )}
        >
          <span className="text-center tabular-nums">{label}</span>
          <span className="line-clamp-2 min-w-0 wrap-anywhere">{title}</span>
        </h3>
        {canFold ? (
          <RunFoldButton
            isOpen={isOpen}
            onToggle={() => folds.setFold({ key: foldKey, isOpen: !isOpen })}
          >
            {isOpen ? null : <RunRings rows={rows} />}
            <span className="tabular-nums">{`${rows.length} done`}</span>
          </RunFoldButton>
        ) : null}
      </div>
      {isEmpty || !isOpen ? null : <RunAgents groupKey={foldKey} agents={agents} page={page} />}
    </section>
  );
};
