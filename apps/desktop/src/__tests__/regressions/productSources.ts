import { copySourcePaths, readCopySource } from './scanCopy';

export type ProductSource = {
  readonly path: string;
  readonly text: string;
};

export const productSources = (): ReadonlyArray<ProductSource> =>
  copySourcePaths().map((path) => ({
    path,
    text: readCopySource({ path })
      .replace(/&apos;|&#39;|’/g, "'")
      .replace(/\s+/g, ' '),
  }));
