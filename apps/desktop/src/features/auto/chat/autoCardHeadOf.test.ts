import { describe, expect, it } from 'vitest';
import { autoCardHeadOf } from './autoCardHeadOf';

type HeadParams = {
  readonly roles: ReadonlyArray<string>;
};

const headOf = ({ roles }: HeadParams) =>
  autoCardHeadOf({ delegations: roles.map((role) => ({ role })) });

describe('autoCardHeadOf', () => {
  it.each([
    { roles: ['planner'], name: 'Plan', past: 'Planned it' },
    { roles: ['scout', 'scout'], name: 'Look', past: 'Looked into it' },
    { roles: ['tester'], name: 'Test', past: 'Tested it' },
    { roles: ['reviewer'], name: 'Review', past: 'Reviewed it' },
    { roles: ['implementer'], name: 'Build', past: 'Built it' },
    { roles: ['scout', 'implementer'], name: 'Build', past: 'Built it' },
    { roles: ['implementer', 'tester', 'reviewer'], name: 'Build', past: 'Built and checked it' },
    { roles: ['ci-fixer'], name: 'Build', past: 'Fixed it' },
    { roles: ['ci-fixer', 'reviewer'], name: 'Build', past: 'Fixed and checked it' },
    { roles: ['docs', 'scribe'], name: 'Build', past: 'Wrote it' },
    { roles: ['git'], name: 'Git', past: 'Worked on the branch' },
  ])('names $roles $name while it runs and "$past" after', ({ roles, name, past }) => {
    expect(headOf({ roles })).toEqual({ name, past });
  });

  it('still names a group whose roles are unknown', () => {
    expect(headOf({ roles: ['something-old'] }).name).toBe('Review');
  });
});
