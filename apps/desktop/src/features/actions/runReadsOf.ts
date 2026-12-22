import type { FactReads } from '../../shared/lib/factRead';

type Params = {
  readonly reads: FactReads;
};

export const runReadsOf = ({ reads }: Params): FactReads => ({ git: reads.git, host: 'read' });
