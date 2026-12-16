import type { RunGraphTry } from '../../../../../auto/graph/runGraphTypes';
import { formatClock } from '../../../../../../shared/utils/time/formatClock';
import { RunGraphProviderMark } from '../RunGraphProviderMark';
import { rowModelOf } from '../rowModelOf';
import { tryWordOf } from './tryWordOf';

type Props = {
  readonly tries: ReadonlyArray<RunGraphTry>;
};

export const StoryTries = ({ tries }: Props) => (
  <ol className="flex flex-col gap-tight">
    {tries.map((attempt) => {
      const model = rowModelOf({ provider: attempt.provider, model: attempt.model });
      const reason = attempt.failovers.join(', ');
      return (
        <li
          key={attempt.delegationId}
          data-story-try={attempt.delegationId}
          className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-default text-muted-foreground"
        >
          <span className="tabular-nums text-faint-foreground">
            {formatClock({ at: attempt.atMs })}
          </span>
          <span className="flex min-w-0 items-center gap-1">
            <RunGraphProviderMark provider={model.providerId} />
            <span className="truncate">
              {[model.label, tryWordOf({ outcome: attempt.outcome }), reason]
                .filter((part) => part !== null && part !== '')
                .join(', ')}
            </span>
          </span>
        </li>
      );
    })}
  </ol>
);
