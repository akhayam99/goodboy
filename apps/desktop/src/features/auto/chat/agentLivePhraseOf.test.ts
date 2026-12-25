import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime, type ProviderRunId, type TurnEvent } from '@goodboy/types';
import { agentLivePhraseOf } from './agentLivePhraseOf';

const RUN = brandId<ProviderRunId>({ value: 'run-impl' });
const AT = brandId<IsoDateTime>({ value: '2026-10-13T12:00:00.000Z' });

type ToolParams = {
  readonly id: string;
  readonly path: string;
};

const startOf = ({ id, path }: ToolParams): TurnEvent => ({
  kind: 'tool_call_start',
  runId: RUN,
  toolUseId: id,
  toolName: 'Read',
  input: { file_path: path },
  at: AT,
});

const endOf = ({ id }: Pick<ToolParams, 'id'>): TurnEvent => ({
  kind: 'tool_call_end',
  runId: RUN,
  toolUseId: id,
  output: '',
  isError: false,
  at: AT,
});

const SAID: TurnEvent = { kind: 'assistant_text', runId: RUN, delta: 'Done with it.', at: AT };

describe('agentLivePhraseOf', () => {
  it('names the tool that runs now, not one that is over', () => {
    const events = [
      startOf({ id: 'one', path: 'src/creditWriter.ts' }),
      startOf({ id: 'two', path: 'src/ledger.ts' }),
      endOf({ id: 'two' }),
    ];

    expect(agentLivePhraseOf({ events, tool: null })).toBe('Reading creditWriter.ts');
    expect(agentLivePhraseOf({ events: [...events, endOf({ id: 'one' })], tool: null })).toBe(
      'Thinking',
    );
  });

  it('says it writes once text comes after the tools', () => {
    const events = [startOf({ id: 'one', path: 'src/ledger.ts' }), endOf({ id: 'one' }), SAID];

    expect(agentLivePhraseOf({ events, tool: null })).toBe('Writing the answer');
  });

  it('uses the live work the app reads for every window when this one has no transcript', () => {
    const tool = { name: 'Bash', command: 'pnpm test', path: null };

    expect(agentLivePhraseOf({ events: undefined, tool })).toBe('Running pnpm test');
    expect(agentLivePhraseOf({ events: undefined, tool: null })).toBeNull();
  });
});
