import {
  insertTurnEventsBatch,
  listDeletedAgentIds,
  type PendingTurnEventInsert,
} from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';

const RETRY_DELAYS_MS = [100, 400, 1600];
const SPLIT_LIMIT_MS = 5000;

type Rows = ReadonlyArray<PendingTurnEventInsert>;

type RowsParams = {
  readonly rows: Rows;
};

type SaveParams = RowsParams & {
  readonly hasWaited: boolean;
};

type SplitParams = {
  readonly rows: Rows;
  readonly error: unknown;
};

type WaitParams = {
  readonly ms: number;
};

export type TurnEventsSaveResult = {
  readonly lost: Rows;
  readonly error: unknown;
};

const wait = ({ ms }: WaitParams): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const withoutDeletedAgents = async ({ rows }: RowsParams): Promise<Rows> => {
  const agentIds = [...new Set(rows.map((row) => row.agentId))];
  const deleted = new Set(await listDeletedAgentIds({ db: tauriDatabase, agentIds }));
  return rows.filter((row) => !deleted.has(row.agentId));
};

const insertLate = async ({ rows }: RowsParams): Promise<void> => {
  await insertTurnEventsBatch(tauriDatabase, await withoutDeletedAgents({ rows }));
};

const halvesOf = ({ rows }: RowsParams): ReadonlyArray<Rows> => {
  const middle = Math.ceil(rows.length / 2);
  return [rows.slice(0, middle), rows.slice(middle)];
};

const saveInHalves = async ({ rows, error }: SplitParams): Promise<TurnEventsSaveResult> => {
  const deadline = Date.now() + SPLIT_LIMIT_MS;
  const lost: PendingTurnEventInsert[] = [];
  const groups = [...halvesOf({ rows })];
  let lastError = error;
  for (let group = groups.shift(); group !== undefined; group = groups.shift()) {
    if (Date.now() >= deadline) {
      lost.push(...group);
      continue;
    }
    try {
      await insertLate({ rows: group });
    } catch (caught) {
      lastError = caught;
      if (group.length === 1) {
        lost.push(...group);
        continue;
      }
      groups.unshift(...halvesOf({ rows: group }));
    }
  }
  return { lost, error: lastError };
};

export const saveTurnEvents = async ({
  rows,
  hasWaited,
}: SaveParams): Promise<TurnEventsSaveResult> => {
  let error: unknown = null;
  try {
    await (hasWaited ? insertLate({ rows }) : insertTurnEventsBatch(tauriDatabase, rows));
    return { lost: [], error };
  } catch (caught) {
    error = caught;
  }
  for (const ms of RETRY_DELAYS_MS) {
    await wait({ ms });
    try {
      await insertLate({ rows });
      return { lost: [], error };
    } catch (caught) {
      error = caught;
    }
  }
  if (rows.length === 1) {
    return { lost: rows, error };
  }
  return saveInHalves({ rows, error });
};
