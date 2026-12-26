import { describe, expect, it } from 'vitest';
import { grantsForTurnOf, onceGrantOf } from './onceGrantOf';

const input = { command: 'ls' };

describe('a yes given to one agent', () => {
  const byName = onceGrantOf({ toolName: 'Shell(ls)', input, nameOnlyAgent: 'harborline' }) ?? '';
  const byCall = onceGrantOf({ toolName: 'Bash', input, nameOnlyAgent: null }) ?? '';

  it('reaches a turn of that agent as the title it was given for', () => {
    expect(grantsForTurnOf({ grants: [byName], nameOnlyAgent: 'harborline' })).toEqual([
      'Shell(ls)',
    ]);
    expect(grantsForTurnOf({ grants: [byCall], nameOnlyAgent: null })).toEqual([byCall]);
  });

  it('falls when the agent is another one by then, so the card asks again', () => {
    expect(grantsForTurnOf({ grants: [byName], nameOnlyAgent: 'northwind' })).toEqual([]);
    expect(grantsForTurnOf({ grants: [byName], nameOnlyAgent: 'harborline-two' })).toEqual([]);
    expect(grantsForTurnOf({ grants: [byName], nameOnlyAgent: null })).toEqual([]);
    expect(grantsForTurnOf({ grants: [byCall, 'WebFetch'], nameOnlyAgent: 'harborline' })).toEqual(
      [],
    );
  });
});
