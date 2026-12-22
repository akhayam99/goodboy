import type { FactRead, FactReads } from '../../shared/lib/factRead';

type Params = {
  readonly reads: FactReads;
};

type ReadParams = {
  readonly read: FactRead;
};

const failedIfReading = ({ read }: ReadParams): FactRead => (read === 'reading' ? 'failed' : read);

export const expiredReadsOf = ({ reads }: Params): FactReads => ({
  git: failedIfReading({ read: reads.git }),
  host: failedIfReading({ read: reads.host }),
  ...(reads.record !== undefined && { record: failedIfReading({ read: reads.record }) }),
});
