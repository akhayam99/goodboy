import { describe, expect, it } from 'vitest';
import { markersOf } from './markersOf';

describe('markersOf', () => {
  it('groups permissions per agent with a count and the tool names once', () => {
    const marks = markersOf({
      permissions: [
        { agentId: 'a', toolName: 'Grep', decision: 'allow' },
        { agentId: 'a', toolName: 'Bash', decision: 'allow' },
        { agentId: 'a', toolName: 'Grep', decision: 'allow' },
        { agentId: 'a', toolName: 'Read', decision: 'deny' },
        { agentId: 'b', toolName: 'Grep', decision: 'deny' },
      ],
    });
    expect(marks.get('a')?.permissions).toEqual([
      { decision: 'allow', count: 3, tools: ['Grep', 'Bash'] },
      { decision: 'deny', count: 1, tools: ['Read'] },
    ]);
    expect(marks.get('b')?.permissions).toEqual([{ decision: 'deny', count: 1, tools: ['Grep'] }]);
  });

  it('gives an agent with nothing no entry', () => {
    expect(markersOf({ permissions: [] }).size).toBe(0);
  });
});
