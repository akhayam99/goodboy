import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import { parseProviderLine } from './parseProviderLine';

const RUN_ID = brandId<ProviderRunId>({ value: 'run-copilot' });
const AT = brandId<IsoDateTime>({ value: '2026-10-28T00:00:00.000Z' });
const CTX = { runId: RUN_ID, now: () => AT };

describe('parseProviderLine', () => {
  it('reads a copilot reply delta with the copilot parser', () => {
    const line = JSON.stringify({
      type: 'assistant.message_delta',
      data: { messageId: 'm1', deltaContent: 'Hi' },
    });
    expect(parseProviderLine({ provider: 'copilot', line, ctx: CTX })).toEqual([
      { kind: 'assistant_text', runId: RUN_ID, delta: 'Hi', at: AT, isPartial: true },
    ]);
  });

  it('reads a copilot tool call, which no other parser knows', () => {
    const line = JSON.stringify({ type: 'tool.execution_start', data: { toolCallId: 'c1' } });
    const copilot = parseProviderLine({ provider: 'copilot', line, ctx: CTX });
    expect(copilot.map((event) => event.kind)).toEqual(['tool_call_start']);
  });

  it('reads the lines an agent you run is normalized into, with the reply once and the refusal as a denial', () => {
    const lines = [
      { type: 'stream_event', event: { type: 'message_start' } },
      {
        type: 'stream_event',
        event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Done' } },
      },
      {
        type: 'assistant',
        message: { id: 'acp-1', content: [{ type: 'text', text: 'Done' }] },
      },
      {
        type: 'result',
        subtype: 'success',
        is_error: false,
        result: 'Done',
        session_id: 's1',
        permission_denials: [
          { tool_name: 'Bash', tool_use_id: 't1', tool_input: { command: 'make' } },
        ],
      },
    ].flatMap((line) =>
      parseProviderLine({ provider: 'acp', line: JSON.stringify(line), ctx: CTX }),
    );

    expect(lines.map((event) => event.kind)).toEqual([
      'assistant_text',
      'permission_request',
      'done',
    ]);
    expect(lines[0]).toMatchObject({ delta: expect.stringContaining('Done'), isPartial: true });
    expect(lines[1]).toMatchObject({ kind: 'permission_request', toolName: 'Bash' });
  });
});
