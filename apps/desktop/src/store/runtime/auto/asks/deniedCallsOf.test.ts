import type { IsoDateTime, ProviderRunId, TurnEvent } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { brandId } from '@goodboy/types';
import { deniedCallsOf } from './deniedCallsOf';

const at = brandId<IsoDateTime>({ value: '2026-12-18T10:00:00.000Z' });
const run = brandId<ProviderRunId>({ value: 'run-1' });
const other = brandId<ProviderRunId>({ value: 'run-2' });

type RequestParams = {
  readonly toolUseId: string;
  readonly runId?: ProviderRunId;
};

const requestOf = ({ toolUseId, runId = run }: RequestParams): TurnEvent => ({
  kind: 'permission_request',
  runId,
  toolUseId,
  toolName: 'Bash',
  input: {},
  at,
});

describe('the denied calls of one run', () => {
  it('lists a request the run never saw allowed, and nothing else', () => {
    const events: ReadonlyArray<TurnEvent> = [
      requestOf({ toolUseId: 'a' }),
      requestOf({ toolUseId: 'b' }),
      requestOf({ toolUseId: 'c', runId: other }),
      {
        kind: 'permission_decision',
        runId: run,
        toolUseId: 'b',
        decision: 'allow',
        ruleId: null,
        decidedBy: 'user',
        at,
      },
    ];
    expect(deniedCallsOf({ events, runId: 'run-1' })).toEqual(['Bash']);
  });

  it('lists nothing for a run that asked for nothing', () => {
    expect(deniedCallsOf({ events: [], runId: 'run-1' })).toEqual([]);
  });
});
