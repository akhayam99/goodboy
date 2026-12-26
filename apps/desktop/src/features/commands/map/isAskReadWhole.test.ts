// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import type { OpenPermissionAsk } from '../../permissions/openPermissionAsksOf';
import { isAskReadWhole } from './isAskReadWhole';

type AskParams = {
  readonly input: unknown;
  readonly toolName?: string;
};

const askOf = ({ input, toolName = 'Bash' }: AskParams): OpenPermissionAsk => ({
  kind: 'permission_request',
  key: 'ask-1',
  toolUseId: 'tool-1',
  toolName,
  runId: brandId<ProviderRunId>({ value: 'run-1' }),
  input,
  at: brandId<IsoDateTime>({ value: '2026-12-01T09:00:00.000Z' }),
});

describe('a request the voice can say whole', () => {
  it('is one short command', () => {
    expect(isAskReadWhole({ ask: askOf({ input: { command: 'pnpm test' } }) })).toBe(true);
  });

  it.each([
    ['two lines', { command: 'pnpm test\nrm -rf .' }],
    ['a run of spaces', { command: 'pnpm  test' }],
    ['a hidden character', { command: 'sh \u202einstall.sh' }],
    ['a run in the background', { command: 'pnpm test', run_in_background: true }],
    ['a timeout', { command: 'pnpm test', timeout: 5000 }],
  ])('is not %s', (_name, input) => {
    expect(isAskReadWhole({ ask: askOf({ input }) })).toBe(false);
  });

  it('is not the edit of a file, whose text the voice leaves out', () => {
    const input = { file_path: '/repo/src/refund.ts', new_string: 'x' };
    expect(isAskReadWhole({ ask: askOf({ input, toolName: 'Edit' }) })).toBe(false);
  });
});
