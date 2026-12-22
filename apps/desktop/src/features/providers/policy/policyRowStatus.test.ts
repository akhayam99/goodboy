import { describe, expect, it } from 'vitest';
import { brandId, type ProviderId } from '@goodboy/types';
import { policyRowStatus } from './policyRowStatus';
import type { PolicyRow } from './policyRows';

const NOW = Date.parse('2026-12-22T10:00:00.000Z');

type RowParams = {
  readonly id: string;
  readonly state: PolicyRow['state'];
  readonly isDefault?: boolean;
};

const rowOf = ({ id, state, isDefault = false }: RowParams): PolicyRow => ({
  id: brandId<ProviderId>({ value: id }),
  state,
  isNew: false,
  isDefault,
  payAsYouGo: false,
  keepAfterLimit: false,
  limitResetsAt: null,
  isAtLimit: false,
  usage: null,
});

const ROWS = [
  rowOf({ id: 'anthropic', state: 'on', isDefault: true }),
  rowOf({ id: 'codex', state: 'on' }),
  rowOf({ id: 'cursor', state: 'on' }),
  rowOf({ id: 'gemini', state: 'backup' }),
  rowOf({ id: 'opencode', state: 'off' }),
] as const;

const textOf = ({ index }: { readonly index: number }): string => {
  const row = ROWS[index];
  if (row === undefined) {
    throw new Error('no row');
  }
  return policyRowStatus({ row, rows: ROWS, nowMs: NOW }).text;
};

describe('policyRowStatus', () => {
  it('says the place of each On provider after the default', () => {
    expect(textOf({ index: 0 })).toBe('Default for new work');
    expect(textOf({ index: 1 })).toBe('Second');
    expect(textOf({ index: 2 })).toBe('Third');
  });

  it('says a Backup provider takes over only when no On provider can run the work', () => {
    expect(textOf({ index: 3 })).toBe('Takes over when none of your On providers can run the work');
  });

  it('keeps Never used for an Off provider', () => {
    expect(textOf({ index: 4 })).toBe('Never used');
  });
});
