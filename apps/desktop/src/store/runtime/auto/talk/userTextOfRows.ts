import { isUserPayload } from '@goodboy/core/auto';
import { framedPartsOf } from '@goodboy/core/framedPartsOf';
import type { AutoOutboxRow } from '@goodboy/db';

type Params = {
  readonly rows: ReadonlyArray<Pick<AutoOutboxRow, 'payload'>>;
};

type TextParams = {
  readonly text: string;
};

const hasFrame = ({ text }: TextParams): boolean =>
  framedPartsOf({ text }).some((part) => part.kind === 'framed');

export const userTextOfRows = ({ rows }: Params): string =>
  rows
    .flatMap((row) => (isUserPayload(row.payload) ? [row.payload.text.trim()] : []))
    .filter((text) => text !== '' && !hasFrame({ text }))
    .join('\n\n');
