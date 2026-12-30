// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { anAssignedRecord, anInboxRecord } from './testing/anInboxRecord';
import { taskStepOf } from './taskStepOf';

describe('taskStepOf', () => {
  it.each([
    ['active', 'In Progress', 'in-progress'],
    ['active', 'In Review', 'in-review'],
    ['active', 'Code review', 'in-review'],
    ['active', 'Previewing', 'in-progress'],
    ['open', 'Todo', 'to-do'],
    ['done', 'Done', 'done'],
  ] as const)('reads a %s issue named %s as %s', (state, stateLabel, step) => {
    expect(taskStepOf({ record: anAssignedRecord({ key: 'a', state, stateLabel }) })).toBe(step);
  });

  it('reads an error nobody resolved as to do', () => {
    expect(taskStepOf({ record: anInboxRecord({ key: 'a' }) })).toBe('to-do');
  });

  it('reads an open pull request as in review and a merged one as done', () => {
    const open = anInboxRecord({ key: 'a', provider: 'bitbucket', kind: 'pr', state: 'open' });

    expect(taskStepOf({ record: open })).toBe('in-review');
    expect(taskStepOf({ record: { ...open, state: 'done' } })).toBe('done');
  });
});
