import { isUserPayload } from '@goodboy/core/auto';
import { framedPartsOf } from '@goodboy/core/framedPartsOf';
import { ownWordsOf } from '@goodboy/core/ownWordsOf';
import type { AutoOutboxRow } from '@goodboy/db';

type Params = {
  readonly rows: ReadonlyArray<Pick<AutoOutboxRow, 'payload'>>;
};

type TextParams = {
  readonly text: string;
};

const writtenTextOf = ({ text }: TextParams): string =>
  framedPartsOf({ text }).some((part) => part.kind === 'framed')
    ? ownWordsOf({ text })
    : text.trim();

export const userTextOfRows = ({ rows }: Params): string =>
  rows
    .flatMap((row) =>
      isUserPayload(row.payload) ? [writtenTextOf({ text: row.payload.text })] : [],
    )
    .filter((text) => text !== '')
    .join('\n\n');
