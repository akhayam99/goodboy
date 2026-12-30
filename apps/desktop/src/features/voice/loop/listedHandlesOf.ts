import type { HandleTable } from '@goodboy/core/voice';
import type { ResolvedValue } from '../../commands/resolvedArgs';

type Params = {
  readonly data: unknown;
  readonly handles: HandleTable<ResolvedValue>;
};

type ItemParams = Pick<Params, 'handles'> & {
  readonly item: unknown;
};

const handleIn = ({ item, handles }: ItemParams): ReadonlyArray<string> => {
  if (typeof item !== 'object' || item === null) {
    return [];
  }
  return Object.values(item)
    .filter((value): value is string => typeof value === 'string')
    .filter((handle) => handles.entryOf({ handle }) !== null)
    .slice(0, 1);
};

export const listedHandlesOf = ({ data, handles }: Params): ReadonlyArray<string> => {
  if (typeof data !== 'object' || data === null) {
    return [];
  }
  const rows = Object.values(data).filter((value) => Array.isArray(value));
  return [...new Set(rows.flat().flatMap((item: unknown) => handleIn({ item, handles })))];
};
