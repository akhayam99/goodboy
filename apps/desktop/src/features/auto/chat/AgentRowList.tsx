import type { ReactNode } from 'react';

export type AgentRowItem = Readonly<{
  key: string;
  isWaiting: boolean;
  node: ReactNode;
}>;

type Props = {
  readonly label: string;
  readonly items: ReadonlyArray<AgentRowItem>;
};

type RunsParams = {
  readonly items: ReadonlyArray<AgentRowItem>;
};

const runsOf = ({ items }: RunsParams): ReadonlyArray<ReadonlyArray<AgentRowItem>> => {
  const runs: AgentRowItem[][] = [];
  for (const item of items) {
    const last = runs.at(-1);
    if (item.isWaiting && last?.at(-1)?.isWaiting === true) {
      last.push(item);
      continue;
    }
    runs.push([item]);
  }
  return runs;
};

export const AgentRowList = ({ label, items }: Props) => (
  <ol aria-label={label} className="flex min-w-0 flex-col gap-default">
    {runsOf({ items }).map((run) => {
      const [first] = run;
      if (first === undefined || !first.isWaiting) {
        return first?.node ?? null;
      }
      return (
        <li key={`waiting-${first.key}`} className="min-w-0">
          <ol aria-label="Waiting" className="flex min-w-0 flex-col gap-1">
            {run.map((item) => item.node)}
          </ol>
        </li>
      );
    })}
  </ol>
);
