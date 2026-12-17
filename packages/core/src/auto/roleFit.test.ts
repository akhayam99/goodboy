import { describe, expect, it } from 'vitest';
import { buildAutoSystemPrompt } from './prompt';
import { roleFitOf, roleFitRuleOf, roleNarrowerMessage } from './roleFit';
import { AUTO_CLOSED_ROLES, isAutoRoleStartable, type AutoDelegationRole } from './roles';

type FitCase = Readonly<{
  title: string | null;
  task: string;
  role: AutoDelegationRole | null;
}>;

const CASES: ReadonlyArray<FitCase> = [
  {
    title: 'Regroup the branch history',
    task: 'Regroup the 12 commits of ak/feat-retry in ledger-core into four clusters.',
    role: 'git',
  },
  {
    title: 'Fix the red lint check',
    task: 'The lint check of notify-relay is red since the last push. Make it pass.',
    role: 'ci-fixer',
  },
  {
    title: null,
    task: 'Find why the CI pipeline fails on payments-api and fix it in the branch.',
    role: 'ci-fixer',
  },
  {
    title: 'Write the pull request body',
    task: 'Write the title and body of the pull request of ak/feat-retry in payments-api.',
    role: 'scribe',
  },
  {
    title: 'Open a draft PR for notify-relay',
    task: 'Open the pull request of the branch as a draft.',
    role: 'scribe',
  },
  {
    title: 'Answer the review threads',
    task: 'Reply to the open review threads of the payments-api pull request and resolve the fixed ones.',
    role: 'scribe',
  },
  {
    title: null,
    task: 'Resolve the 40 review threads already fixed on ak/feat-retry in ledger-core.',
    role: 'scribe',
  },
  {
    title: 'Fix the review comments',
    task: 'Fix the null check the reviewer flagged in the payments-api checkout.',
    role: null,
  },
  {
    title: 'Add tests for the retry cap',
    task: 'Add tests for the retry cap in payments-api: zero, one and the cap itself.',
    role: 'tester',
  },
  {
    title: null,
    task: 'The webhook dedupe of notify-relay has no regression test. Write one that restarts the worker.',
    role: 'tester',
  },
  {
    title: 'Update the README of ledger-core',
    task: 'Describe the new export flags in the README.',
    role: 'docs',
  },
  {
    title: 'Write the changelog entry',
    task: 'Write the changelog entry of Cascadia 0.31.15 from the merged pull requests.',
    role: 'docs',
  },
  {
    title: 'Fix the checkout total rounding',
    task: 'Fix the rounding bug in the checkout total of payments-api.',
    role: null,
  },
  {
    title: 'Add a retry limit to notify-relay',
    task: 'Add a retry limit to notify-relay. Update docs/auto.md and add tests for it.',
    role: null,
  },
  {
    title: 'Implement the Acme backoff',
    task: 'Implement the backoff in ledger-core. Do not open a PR and never squash commits.',
    role: null,
  },
];

describe('roleFitOf', () => {
  it('lands fifteen mock tasks on their role', () => {
    expect(CASES).toHaveLength(15);
    for (const entry of CASES) {
      expect({
        task: entry.task,
        role: roleFitOf({ title: entry.title, task: entry.task }),
      }).toEqual({ task: entry.task, role: entry.role });
    }
  });

  it.each([
    'Address the review comments on the open PR of Harborline.',
    'Add a squash option to the merge menu of Northwind.',
    'Split the history view component of Acme in two.',
    'Reword the error message of the payments-api retry.',
    "Don't touch the README, change the parser of ledger-core.",
  ])('leaves a code task to the implementer: %s', (task) => {
    expect(roleFitOf({ title: null, task })).toBeNull();
  });

  it.each<readonly [string, AutoDelegationRole | null]>([
    ['The lint check is failing. Make it pass.', 'ci-fixer'],
    ['The build of notify-relay fails since Monday.', 'ci-fixer'],
    ['Write the title and body of the pull request.', 'scribe'],
    ['Update docs/auto.md to describe the new option.', 'docs'],
    ['Describe the flags in packages/ledger-core/README.md.', 'docs'],
    ['The parser has no regression test. Write one.', 'tester'],
    ['Do not add regression tests; fix the parser.', null],
    ['The parser is not untested; fix the rounding bug.', null],
    ['Do not under any circumstances ever open a PR.', null],
    ['Do not rewrite but open a PR.', 'scribe'],
    ['Fix the parser, then add tests and update docs/auto.md.', null],
    ['Fix the parser, then update the docs.', null],
    ['Fix the parser of payments-api, add tests and update the docs.', null],
    ['In ledger-core, add tests for the retry cap.', 'tester'],
    ['Move the PR base to main and delete the old branch.', 'git'],
    ['Change the base of the pull request to release/1.2.', 'git'],
    ['Retarget the pull request of ak/feat-retry onto main.', 'git'],
    ['Rebase ak/feat-retry onto main and force push it.', 'git'],
    ['Squash the commits of ak/feat-retry, then push.', 'git'],
    ['Reword the last commit of Harborline.', 'git'],
    ['Group the commits of payments-api by feature.', 'git'],
    ['Delete the remote branch of the merged retry work.', 'git'],
    ['Cherry-pick the fix from ak/fix-ledger onto ak/feat-retry.', 'git'],
    ['Do not rebase; fix the parser of ledger-core.', null],
    ['Fix the base class of the Acme parser.', null],
    ['Never force push; add a retry cap to notify-relay.', null],
    ['Fix the parser. Then rebase onto main.', null],
  ])('fits %s on %s', (task, role) => {
    expect(roleFitOf({ title: null, task })).toBe(role);
  });

  it('never returns a role Auto cannot start', () => {
    for (const entry of CASES) {
      const role = roleFitOf({ title: entry.title, task: entry.task });
      for (const closed of AUTO_CLOSED_ROLES) {
        expect(role).not.toBe(closed);
      }
    }
  });
});

describe('roleNarrowerMessage', () => {
  it('names the narrower role and the roleReason way out', () => {
    expect(roleNarrowerMessage({ fit: 'tester', chosen: 'implementer' })).toBe(
      'This task asks for tests: a tester fits. It was started as the implementer you chose. Next time send this kind of task to a tester ("role":"tester"), or keep the implementer with "roleReason": one line on why the implementer fits better.',
    );
  });

  it('only ever names a role Auto can start', () => {
    for (const entry of CASES) {
      const fit = roleFitOf({ title: entry.title, task: entry.task });
      if (fit === null || fit === 'implementer') {
        continue;
      }
      expect(isAutoRoleStartable({ role: fit })).toBe(true);
    }
  });
});

describe('roleFitRuleOf', () => {
  it('names the docs, scribe and tester triggers roleFitOf enforces', () => {
    const rule = roleFitRuleOf();
    expect(rule).toContain('README, changelog, docs or release notes: docs.');
    expect(rule).toContain('Pull request text or review threads: scribe.');
    expect(rule).toContain('Writing tests: tester.');
    expect(rule).toContain('"roleReason"');
    expect(roleFitOf({ title: null, task: 'Fix a typo in the Northwind README.' })).toBe('docs');
    expect(roleFitOf({ title: null, task: 'Write the pull request title for ak/fix-retry.' })).toBe(
      'scribe',
    );
    expect(roleFitOf({ title: null, task: 'Add tests for the Harborline retry limit.' })).toBe(
      'tester',
    );
  });

  it('names every role roleFitOf can return', () => {
    const rule = roleFitRuleOf();
    const tasks = [
      'Fix the red lint check on ak/fix-retry.',
      'Write the pull request title for ak/fix-retry.',
      'Add tests for the Harborline retry limit.',
      'Fix a typo in the Northwind README.',
      'Regroup the 12 commits of ak/feat-retry into four clusters.',
      'Retarget the pull request of ak/feat-retry onto main.',
    ];
    for (const task of tasks) {
      const role = roleFitOf({ title: null, task });
      expect(role).not.toBeNull();
      expect(rule, task).toContain(role === 'implementer' ? 'implementer' : `: ${role}.`);
    }
  });

  it('reaches the Lead system prompt', () => {
    const prompt = buildAutoSystemPrompt({ level: 3 });
    expect(prompt).toContain(roleFitRuleOf());
  });
});
