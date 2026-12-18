import { createHandleTable, type HandleTable } from '@goodboy/core/voice';
import type { ResolvedValue } from '../../commands/resolvedArgs';

export const handleTableOf = (): HandleTable<ResolvedValue> =>
  createHandleTable<ResolvedValue>({
    isSame: ({ a, b }) =>
      typeof a === 'object' && typeof b === 'object'
        ? a.repo === b.repo && a.number === b.number
        : a === b,
  });
