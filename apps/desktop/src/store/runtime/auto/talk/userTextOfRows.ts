import { isUserPayload } from '@goodboy/core/auto';
import type { AutoOutboxRow } from '@goodboy/db';

type Params = {
  readonly rows: ReadonlyArray<Pick<AutoOutboxRow, 'payload'>>;
};

export const userTextOfRows = ({ rows }: Params): string =>
  rows
    .flatMap((row) => (isUserPayload(row.payload) ? [row.payload.text.trim()] : []))
    .filter((text) => text !== '')
    .join('\n\n');
