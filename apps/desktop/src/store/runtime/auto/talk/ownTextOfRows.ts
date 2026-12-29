import { isUserPayload, storedOwnTextOf } from '@goodboy/core/auto';
import type { AutoOutboxRow } from '@goodboy/db';

type Params = {
  readonly rows: ReadonlyArray<Pick<AutoOutboxRow, 'payload'>>;
};

export const ownTextOfRows = ({ rows }: Params): string =>
  rows
    .filter((row) => isUserPayload(row.payload))
    .map((row) => storedOwnTextOf({ value: row.payload }))
    .filter((text) => text !== '')
    .join('\n\n');
