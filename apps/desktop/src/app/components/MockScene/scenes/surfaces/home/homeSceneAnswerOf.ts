import type { InvokeArgs } from '@tauri-apps/api/core';
import { payloadString } from '../../audit/ipcPayload';
import type { HomeDay } from './homeDay';
import { homeLineRows } from './homeLineRows';
import { homeTraceRows } from './homeTraceRows';

type Params = {
  readonly day: HomeDay;
  readonly command: string;
  readonly payload: InvokeArgs | undefined;
};

const TRACE = 'WITH own AS MATERIALIZED';

const LINES = 'FROM context_slots\n      WHERE session_id IN';

export const homeSceneAnswerOf = ({ day, command, payload }: Params): unknown => {
  if (command !== 'db_select') {
    return undefined;
  }
  const sql = payloadString({ payload, key: 'sql' }) ?? '';
  if (sql.includes(TRACE)) {
    return homeTraceRows({ day, now: Date.now() });
  }
  return sql.includes(LINES) ? homeLineRows({ now: Date.now() }) : undefined;
};
