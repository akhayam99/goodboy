import { AUTO_NOTED_CODE, isRefusalPayload } from '@goodboy/core/auto';
import type { AutoOutboxRow } from '@goodboy/db';
import type { AutoRefusal } from './state';

type Params = {
  readonly rows: ReadonlyArray<AutoOutboxRow>;
};

export const refusalsOf = ({ rows }: Params): ReadonlyArray<AutoRefusal> =>
  rows
    .flatMap((row): ReadonlyArray<AutoRefusal> => {
      if (
        row.kind !== 'refusal' ||
        !isRefusalPayload(row.payload) ||
        row.payload.code === AUTO_NOTED_CODE
      ) {
        return [];
      }
      return [
        {
          rowId: String(row.id),
          createdAt: row.createdAt,
          runId: row.payload.runId,
          readByRunId: row.acceptedRunId,
          action: row.payload.action,
          code: row.payload.code,
          roles: (row.payload.roles ?? []).filter((role) => typeof role === 'string'),
        },
      ];
    })
    .sort((first, second) => first.createdAt - second.createdAt);
