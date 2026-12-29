vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type PermissionRule,
  type PermissionRuleId,
  type ProviderRunId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { resetStorySpies, stubStoryInvoke } from '../../storyHarness';
import { auditToolCall } from './auditToolCall';

type AuditInput = {
  readonly decision: string;
};

type InsertParams = {
  readonly input: AuditInput;
};

type RecordParams = {
  readonly userAgent: string;
};

const AT = brandId<IsoDateTime>({ value: '2026-08-22T10:00:00.000Z' });
const RUN_ID = brandId<ProviderRunId>({ value: 'run-1' });
const DENY_ACME: PermissionRule = {
  id: brandId<PermissionRuleId>({ value: 'acme' }),
  scope: 'global',
  decision: 'deny',
  pattern: { tool: 'Read', argsMatcher: '//x/Acme/**' },
  priority: 0,
  createdAt: AT,
  updatedAt: AT,
};

let recorded: Array<string>;

const recordOn = async ({ userAgent }: RecordParams): Promise<ReadonlyArray<string>> => {
  vi.stubGlobal('navigator', { userAgent });
  await auditToolCall({
    event: {
      kind: 'tool_call_start',
      runId: RUN_ID,
      toolUseId: 'tool-1',
      toolName: 'Read',
      input: { file_path: '/x/acme/a.ts' },
      at: AT,
    },
    runId: RUN_ID,
    sessionId: brandId<SessionId>({ value: 'session-1' }),
    workspaceId: brandId<WorkspaceId>({ value: 'ws-1' }),
    effectiveRules: [DENY_ACME],
  });
  return recorded;
};

beforeEach(() => {
  resetStorySpies();
  recorded = [];
  stubStoryInvoke({
    permission_audit_insert: ({ input }: InsertParams) => {
      recorded.push(input.decision);
      return input;
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it('reads /x/acme as the denied /x/Acme on Windows', async () => {
  expect(await recordOn({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' })).toEqual([
    'deny',
  ]);
});

it.each(['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'Mozilla/5.0 (X11; Linux x86_64)'])(
  'reads /x/acme and /x/Acme as two folders on %s',
  async (userAgent) => {
    expect(await recordOn({ userAgent })).toEqual([]);
  },
);
