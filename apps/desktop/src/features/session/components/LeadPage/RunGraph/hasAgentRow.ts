import type { WorkAgent } from '../../../work/workTypes';

type Params = {
  readonly agents: ReadonlyArray<WorkAgent>;
  readonly rowKey: string | null;
};

export const hasAgentRow = ({ agents, rowKey }: Params): boolean =>
  rowKey !== null &&
  agents.some(
    ({ row, helpers }) => row.key === rowKey || helpers.some((helper) => helper.row.key === rowKey),
  );
