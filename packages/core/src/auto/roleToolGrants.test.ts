import { describe, expect, it } from 'vitest';
import { bashGrantMatches } from './bashGrantMatches';
import { childAskVerdictOf } from './childAskVerdictOf';
import { jobBriefOf } from './jobBrief';
import { AUTO_JOBS } from './jobs';
import { roleToolFlagsOf } from './roleToolFlags';

const ROOT = '/work/payments-api-wt';
const OTHER_ROOT = '/work/notify-relay-wt';
const MOUNTS = [ROOT, OTHER_ROOT];

type CommandParams = {
  readonly grants: ReadonlyArray<string>;
  readonly command: string;
};

const isMatched = ({ grants, command }: CommandParams): boolean =>
  grants.some((grant) => bashGrantMatches({ grant, command }));

describe('the git grants of a role come from the mounts', () => {
  it('grants git -C on an exact mount root and on no other path', () => {
    const { allowed } = roleToolFlagsOf({ role: 'git', mountRoots: MOUNTS, isWindows: false });
    expect(isMatched({ grants: allowed, command: `git -C ${ROOT} status` })).toBe(true);
    expect(isMatched({ grants: allowed, command: `git -C ${OTHER_ROOT} rebase main` })).toBe(true);
    expect(isMatched({ grants: allowed, command: 'git -C /work/ledger-core status' })).toBe(false);
    expect(isMatched({ grants: allowed, command: `git -C ${ROOT}-old status` })).toBe(false);
    expect(allowed.some((grant) => grant.includes('git -C *'))).toBe(false);
  });

  it('grants no git -C path when the session has no mount', () => {
    const { allowed } = roleToolFlagsOf({ role: 'git', isWindows: false });
    expect(allowed.some((grant) => grant.includes('git -C'))).toBe(false);
  });

  it('keeps a push and an interactive rebase denied behind git -C', () => {
    const { denied } = roleToolFlagsOf({ role: 'git', mountRoots: MOUNTS, isWindows: false });
    expect(isMatched({ grants: denied, command: `git -C ${ROOT} push origin ak/spike` })).toBe(
      true,
    );
    expect(isMatched({ grants: denied, command: `git -C ${ROOT} rebase -i main` })).toBe(true);
    expect(isMatched({ grants: denied, command: `git -C ${ROOT} rebase main` })).toBe(false);
  });

  it('gives a reading job git -C reads and no git -C write', () => {
    const { allowed, denied } = roleToolFlagsOf({
      role: 'scout',
      mountRoots: MOUNTS,
      isWindows: false,
    });
    expect(isMatched({ grants: allowed, command: `git -C ${ROOT} log --oneline` })).toBe(true);
    expect(isMatched({ grants: allowed, command: `git -C ${ROOT} commit -m x` })).toBe(false);
    expect(isMatched({ grants: denied, command: `git -C ${ROOT} commit -m x` })).toBe(true);
  });

  it('gives the old rewriter name the grants of the git job', () => {
    expect(roleToolFlagsOf({ role: 'rewriter', mountRoots: MOUNTS, isWindows: false })).toEqual(
      roleToolFlagsOf({ role: 'git', mountRoots: MOUNTS, isWindows: false }),
    );
  });

  it('agrees between the grant list and the verdict for every verb of every job', () => {
    const verbs = [
      'status',
      'log',
      'diff',
      'show',
      'rebase main',
      'rebase -i main',
      'commit -m x',
      'add .',
      'reset --hard',
      'branch -D ak/old',
      'checkout ak/x',
      'push origin ak/x',
      'push --force origin ak/x',
      'worktree remove /work/x',
      'clean -fd',
      'stash',
      'tag v1',
      'merge main',
    ];
    for (const job of AUTO_JOBS) {
      const flags = roleToolFlagsOf({ role: job, mountRoots: MOUNTS, isWindows: false });
      for (const verb of verbs) {
        for (const command of [`git ${verb}`, `git -C ${ROOT} ${verb}`, `git -C /work/x ${verb}`]) {
          const isGranted =
            flags.isGrantOnly &&
            isMatched({ grants: flags.allowed, command }) &&
            !isMatched({ grants: flags.denied, command });
          const verdict = childAskVerdictOf({
            job,
            toolName: 'Bash',
            input: { command },
            mountRoots: MOUNTS,
            isWindows: false,
          });
          expect(verdict.kind === 'row', `${job}: ${command}`).toBe(isGranted);
        }
      }
    }
  });
});

describe('the can-run line of a brief', () => {
  it('lists what every job runs and sends a pull request read to the bridge', () => {
    for (const job of AUTO_JOBS) {
      const brief = jobBriefOf({ job, area: null, isWindows: false });
      expect(brief).toContain('You can run:');
      expect(brief).toContain('`pr-comments`');
      expect(brief).toContain('never with `gh api graphql`');
      expect(brief).toContain('Never close with `needs="shell"`');
    }
  });

  it('tells a writer and the git job how to hand a push over', () => {
    for (const job of ['implementer', 'tester', 'docs', 'ci-fixer', 'git'] as const) {
      const brief = jobBriefOf({ job, area: null, isWindows: false });
      expect(brief).toContain('You never run `git push`');
      expect(brief).toContain('say in your report which branch should be pushed');
    }
    expect(jobBriefOf({ job: 'git', area: null, isWindows: false })).toContain(
      'every history and branch command',
    );
  });
});
