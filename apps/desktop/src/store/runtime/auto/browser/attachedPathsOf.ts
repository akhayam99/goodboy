import type { AutoOutboxRow } from '@goodboy/db';
import { childPathOf } from '../../../../shared/utils/nativePath/childPathOf';
import { userImagesOf } from '../userImagesOf';

type Params = {
  readonly row: Pick<AutoOutboxRow, 'payload'>;
};

export const attachedPathsOf = ({ row }: Params): ReadonlyArray<string> =>
  userImagesOf({ rows: [row] }).flatMap(({ dir, relPath }) =>
    dir === undefined ? [] : [childPathOf({ folder: dir, relPath })],
  );
