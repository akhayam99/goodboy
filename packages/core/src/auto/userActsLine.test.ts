import { describe, expect, it } from 'vitest';
import { USER_ACTS_HEADER, userActsLineOf, type UserAct } from './userActsLine';

const act = (overrides: Partial<UserAct>): UserAct => ({
  kind: 'pr_merged',
  name: 'ledger-core',
  number: 421,
  ...overrides,
});

describe('the line of what changed since the last turn', () => {
  it('writes nothing when nothing changed', () => {
    expect(userActsLineOf({ acts: [] })).toBe('');
  });

  it('states a merged pull request as a plain fact and never names an author', () => {
    const line = userActsLineOf({ acts: [act({})] });
    expect(line.startsWith(USER_ACTS_HEADER)).toBe(true);
    expect(USER_ACTS_HEADER).toBe('WHAT CHANGED SINCE YOUR LAST TURN');
    expect(line).toContain('The pull request #421 of ledger-core was merged.');
    expect(line).not.toContain('The user merged');
    expect(line).toContain('This branch is finished in ledger-core.');
    expect(line).toContain('delegate no writer to ledger-core.');
  });

  it('says a closed pull request ended without a merge', () => {
    const line = userActsLineOf({ acts: [act({ kind: 'pr_closed' })] });
    expect(line).toContain('The pull request #421 of ledger-core was closed without a merge.');
    expect(line).toContain('This branch is finished in ledger-core.');
  });

  it('names the live mounts and says work there goes on', () => {
    const line = userActsLineOf({
      acts: [act({})],
      scope: { finishedNames: ['ledger-core'], liveNames: ['notify-relay'] },
    });
    expect(line).toContain('delegate no writer to ledger-core.');
    expect(line).toContain('notify-relay is still live: work there goes on as usual.');
  });

  it('says nothing of a finished branch when the mount has a newer open pull request', () => {
    const line = userActsLineOf({
      acts: [act({})],
      scope: { finishedNames: [], liveNames: ['ledger-core'] },
    });
    expect(line).toContain('The pull request #421 of ledger-core was merged.');
    expect(line).not.toContain('finished');
    expect(line).not.toContain('delegate no writer');
  });

  it('names each other change on its own plain line', () => {
    const line = userActsLineOf({
      acts: [
        act({ kind: 'rebase_requested', name: 'notify-relay', number: null }),
        act({ kind: 'project_detached', name: null, number: null }),
        act({ kind: 'branch_switched', name: 'payments-api', number: null }),
      ],
    });
    expect(line).toContain('notify-relay was rebased.');
    expect(line).toContain('A project was detached from this task.');
    expect(line).toContain('The branch of payments-api was switched.');
    expect(line).not.toContain('The user');
    expect(line).not.toContain('finished');
  });

  it('states the fact and the choice, and no refusal, once the user chose to continue', () => {
    const line = userActsLineOf({ acts: [act({})], isWaived: true });
    expect(line).toContain('The pull request #421 of ledger-core was merged.');
    expect(line).toContain(
      'The pull request is merged, the user chose to continue on this branch, so do the work here and open a new pull request.',
    );
    expect(line).not.toContain('This branch is finished');
    expect(line).not.toContain('New work needs a new task');
  });

  it('says closed, not merged, in the choice line of a closed pull request', () => {
    const line = userActsLineOf({ acts: [act({ kind: 'pr_closed' })], isWaived: true });
    expect(line).toContain('The pull request is closed, the user chose to continue');
  });
});
