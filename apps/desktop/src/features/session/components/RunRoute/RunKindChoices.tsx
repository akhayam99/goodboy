import { ROW_INTERACTIVE, cn } from '@goodboy/ui';
import type { RunRouteChoice } from '../../startRun/changeRunRoute';
import type { RunKindChoice } from './runKindChoicesOf';

type ChooseParams = {
  readonly choice: RunRouteChoice;
};

type Props = {
  readonly choices: ReadonlyArray<RunKindChoice>;
  readonly heading: string;
  readonly isBusy: boolean;
  readonly onChoose: (params: ChooseParams) => void;
};

export const RunKindChoices = ({ choices, heading, isBusy, onChoose }: Props) => {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {choices.length === 0 ? null : (
        <div role="group" aria-label={heading} className="flex min-w-0 flex-col gap-1">
          <span aria-hidden className="text-meta text-muted-foreground">
            {heading}
          </span>
          <ul className="flex min-w-0 flex-col">
            {choices.map((entry) => (
              <li key={entry.key} className="flex min-w-0">
                <button
                  type="button"
                  disabled={isBusy}
                  data-run-kind-choice={entry.key}
                  onClick={() => onChoose({ choice: entry.choice })}
                  className={cn(
                    'flex min-w-0 flex-1 rounded-md px-2 py-1 text-left text-ui text-foreground',
                    ROW_INTERACTIVE,
                  )}
                >
                  <span className="min-w-0 truncate">{entry.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
