import { describe, expect, it } from 'vitest';
import { brandId, type ProviderRunId } from '@goodboy/types';
import type { AnsweredAsk } from '../../../features/permissions/askBatchOf';
import { permissionRowOf } from './permissionRowOf';

const ask = (overrides: Partial<AnsweredAsk>): AnsweredAsk => ({
  toolUseId: 'tu-1',
  runId: brandId<ProviderRunId>({ value: 'run-1' }),
  toolName: 'Read',
  input: {},
  decision: 'allow',
  scope: 'once',
  reason: undefined,
  ...overrides,
});

describe('permissionRowOf', () => {
  it('carries no words for an answer with no reason', () => {
    expect(permissionRowOf({ held: [ask({})] })).toEqual({ rowOrigin: 'permission' });
  });

  it('keeps the reasons of the held denials before the last one', () => {
    const held = [
      ask({ decision: 'deny', reason: 'use the ledger-core client' }),
      ask({ decision: 'allow', reason: 'ignored on an allow' }),
      ask({ decision: 'deny', reason: '  ' }),
    ];

    expect(permissionRowOf({ held, reason: ' rename the guard ' })).toEqual({
      rowOrigin: 'permission',
      userText: 'use the ledger-core client\nrename the guard',
    });
  });

  it('is a plain no only when every answer of the batch is a no', () => {
    const no = ask({ decision: 'deny' });

    expect(permissionRowOf({ held: [no], isNo: true }).isPermissionNo).toBe(true);
    expect(permissionRowOf({ held: [no, ask({})], isNo: true }).isPermissionNo).toBeUndefined();
    expect(permissionRowOf({ held: [no] }).isPermissionNo).toBeUndefined();
  });

  it('keeps the held reasons when the batch ends in an allow', () => {
    const held = [ask({ decision: 'deny', reason: 'not that file' })];

    expect(permissionRowOf({ held })).toEqual({
      rowOrigin: 'permission',
      userText: 'not that file',
    });
  });
});
