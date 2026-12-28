import { isResultsPayload } from '@goodboy/core/auto';
import type { AutoOutboxRow } from '@goodboy/db';

type Params = {
  readonly row: Pick<AutoOutboxRow, 'payload'>;
};

export const isFreshReturn = ({ row: { payload } }: Params): boolean =>
  isResultsPayload(payload) && typeof payload.returnOf === 'string' && payload.isRepeat !== true;
