import { describe, expect, it } from 'vitest';
import { userActsLineOf, type UserAct } from './userActsLine';

const act = (overrides: Partial<UserAct>): UserAct => ({
  kind: 'pr_merged',
  name: 'ledger-core',
  number: 421,
  ...overrides,
});

describe('the line of what the user did by hand', () => {
  it('writes nothing when the user did nothing', () => {
    expect(userActsLineOf({ acts: [] })).toBe('');
  });

  it('says a merged pull request finishes the branch and asks for a new task', () => {
    const line = userActsLineOf({ acts: [act({})] });
    expect(line).toContain('The user merged the pull request #421 of ledger-core.');
    expect(line).toContain('This branch is finished.');
    expect(line).toContain('New work needs a new task');
  });

  it('says a closed pull request finishes the branch too', () => {
    const line = userActsLineOf({ acts: [act({ kind: 'pr_closed' })] });
    expect(line).toContain('closed the pull request #421 of ledger-core without merging it');
    expect(line).toContain('This branch is finished.');
  });

  it('names each other act on its own plain line', () => {
    const line = userActsLineOf({
      acts: [
        act({ kind: 'rebase_requested', name: 'notify-relay', number: null }),
        act({ kind: 'project_detached', name: null, number: null }),
        act({ kind: 'branch_switched', name: 'payments-api', number: null }),
      ],
    });
    expect(line).toContain('The user rebased notify-relay.');
    expect(line).toContain('The user detached a project from this task.');
    expect(line).toContain('The user switched the branch of payments-api.');
    expect(line).not.toContain('finished');
  });
});
