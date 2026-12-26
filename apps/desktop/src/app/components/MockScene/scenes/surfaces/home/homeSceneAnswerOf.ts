import type { InvokeArgs } from '@tauri-apps/api/core';
import { payloadString } from '../../audit/ipcPayload';
import type { HomeDay } from './homeDay';
import { homeTraceRows } from './homeTraceRows';

type Params = {
  readonly day: HomeDay;
  readonly command: string;
  readonly payload: InvokeArgs | undefined;
};

const TRACE = 'WITH own AS MATERIALIZED';

export const homeSceneAnswerOf = ({ day, command, payload }: Params): unknown =>
  command === 'db_select' && (payloadString({ payload, key: 'sql' }) ?? '').includes(TRACE)
    ? homeTraceRows({ day, now: Date.now() })
    : undefined;
