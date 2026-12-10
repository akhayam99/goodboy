import type { PortRow } from '@goodboy/core/monitoring';

type Params = {
  readonly rows: ReadonlyArray<Pick<PortRow, 'port' | 'state'>>;
};

export const portsInUseOf = ({ rows }: Params): number =>
  new Set(rows.filter((row) => row.state === 'listening').map((row) => row.port)).size;
