import { describe, expect, it } from 'vitest';
import { TEST_NOW, nextProviderRunId } from '@goodboy/types/testing';
import type { TranscriptItem } from './transcript-items';
import { toolActOf } from './toolActOf';

type ToolItem = Extract<TranscriptItem, { kind: 'tool_call' }>;

const itemOf = ({
  toolName,
  input,
}: {
  readonly toolName: string;
  readonly input: unknown;
}): ToolItem => ({
  kind: 'tool_call',
  key: 'k1',
  toolUseId: 'u1',
  toolName,
  input,
  output: null,
  isError: false,
  ended: false,
  runId: nextProviderRunId(),
  startedAt: TEST_NOW,
  endedAt: null,
});

describe('toolActOf for Figma', () => {
  it('names the tool and the node', () => {
    expect(
      toolActOf({
        item: itemOf({ toolName: 'mcp__figma__get_metadata', input: { nodeId: '12:34' } }),
      }),
    ).toBe('Figma: get_metadata on 12:34');
  });

  it('names the tool alone when the call has no node, and covers the plugin key', () => {
    expect(
      toolActOf({ item: itemOf({ toolName: 'mcp__plugin_figma_figma__whoami', input: {} }) }),
    ).toBe('Figma: whoami');
  });

  it('leaves any other mcp tool name as it was', () => {
    expect(toolActOf({ item: itemOf({ toolName: 'mcp__github__list_issues', input: {} }) })).toBe(
      'mcp__github__list_issues',
    );
  });
});
