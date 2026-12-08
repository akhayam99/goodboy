import { copySourcePaths, readCopySource } from './scanCopy';
import type { CopyString } from './scanCopySource';
import { scanDescriptionExtrasSource } from './scanDescriptionExtrasSource';

export const scanDescriptionExtras = (): ReadonlyArray<CopyString> =>
  copySourcePaths().flatMap((path) =>
    scanDescriptionExtrasSource({ path, text: readCopySource({ path }) }),
  );
