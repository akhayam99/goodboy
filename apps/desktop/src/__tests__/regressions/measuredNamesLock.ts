import { createHash } from 'crypto';
import type { NamesLock } from './NamesLock';
import type { RetiredName } from './RetiredName';

type Params = {
  readonly names: unknown;
  readonly formerBlock: string;
  readonly formers: ReadonlyArray<readonly [string, ReadonlyArray<string>]>;
  readonly retired: ReadonlyArray<RetiredName>;
};

type HashParams = {
  readonly value: unknown;
};

const hashOf = ({ value }: HashParams): string =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

export const measuredNamesLock = ({ names, formerBlock, formers, retired }: Params): NamesLock => ({
  names: hashOf({ value: names }),
  former: hashOf({ value: [formerBlock.replace(/[\s,]/g, ''), formers] }),
  retired: hashOf({
    value: retired.map(({ id, pattern, use, allowedPaths }) => [
      id,
      pattern.source,
      pattern.flags,
      use,
      allowedPaths?.source ?? '',
      allowedPaths?.flags ?? '',
    ]),
  }),
});
