import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildAutoSystemPrompt } from './prompt';
import { AUTO_JOBS, JOBS } from './jobs';
import {
  AUTO_SET_CAPABILITIES,
  jobCapabilitiesOf,
  roleHasCapability,
  rolesWithCapabilityOf,
} from './roleCapabilities';
import { roleToolFlagsOf } from './roleToolFlags';
import { AUTO_DELEGATION_ROLES } from './roles';

describe('the capabilities of a permission set', () => {
  it('gives every job the reading and the checks and no job a merge', () => {
    for (const role of AUTO_DELEGATION_ROLES) {
      for (const capability of ['readFiles', 'search', 'readCommands', 'runChecks'] as const) {
        expect(roleHasCapability({ role, capability }), `${role} ${capability}`).toBe(true);
      }
      expect(roleHasCapability({ role, capability: 'merge' })).toBe(false);
    }
  });

  it('derives the capabilities of a job from its set and nothing else', () => {
    for (const job of AUTO_JOBS) {
      expect(jobCapabilitiesOf({ job })).toBe(AUTO_SET_CAPABILITIES[JOBS[job].set]);
    }
  });

  it('lets only the write jobs edit files', () => {
    expect(rolesWithCapabilityOf({ capability: 'editFiles' })).toEqual([
      'implementer',
      'tester',
      'docs',
      'ci-fixer',
    ]);
  });

  it('lets the write jobs and the git job commit and push, and only the git job move a branch', () => {
    expect(rolesWithCapabilityOf({ capability: 'commit' })).toEqual([
      'implementer',
      'tester',
      'docs',
      'ci-fixer',
      'git',
    ]);
    expect(rolesWithCapabilityOf({ capability: 'pushBranch' })).toEqual(
      rolesWithCapabilityOf({ capability: 'commit' }),
    );
    for (const capability of [
      'retargetPullRequest',
      'closePullRequest',
      'deleteRemoteBranch',
    ] as const) {
      expect(rolesWithCapabilityOf({ capability })).toEqual(['git']);
    }
  });

  it('gives the git job history, checks and the app actions, and no file edit', () => {
    expect(jobCapabilitiesOf({ job: 'git' })).toEqual([
      'readFiles',
      'search',
      'readCommands',
      'runChecks',
      'commit',
      'pushBranch',
      'retargetPullRequest',
      'closePullRequest',
      'deleteRemoteBranch',
    ]);
    expect(roleHasCapability({ role: 'git', capability: 'editFiles' })).toBe(false);
    expect(roleHasCapability({ role: 'git', capability: 'writeToHost' })).toBe(false);
  });

  it('gives the scribe the host text and no commit', () => {
    expect(rolesWithCapabilityOf({ capability: 'writeToHost' })).toEqual(['scribe']);
    expect(roleHasCapability({ role: 'scribe', capability: 'commit' })).toBe(false);
  });

  it('reads the old rewriter name as the git job', () => {
    for (const capability of AUTO_SET_CAPABILITIES.history) {
      expect(roleHasCapability({ role: 'rewriter', capability })).toBe(true);
    }
  });
});

describe('the tool flags of a role', () => {
  it('gives the scribe a read-only shell and no write to the host', () => {
    const flags = roleToolFlagsOf({ role: 'scribe', isWindows: false });
    expect(flags.isGrantOnly).toBe(true);
    expect(flags.tools).toEqual(['Read', 'Grep', 'Glob', 'Bash']);
    expect(flags.allowed).toEqual(
      roleToolFlagsOf({ role: 'reviewer', isWindows: false }).allowed.filter(
        (grant) => !grant.includes('query browser'),
      ),
    );
    expect(flags.allowed.some((grant) => /gh pr (comment|edit)/.test(grant))).toBe(false);
    expect(flags.denied).toContain('Bash(git push:*)');
    expect(flags.denied).toContain('Bash(git commit:*)');
    expect(flags.denied).toContain('Bash(gh pr comment:*)');
    expect(flags.denied).toContain('Bash(gh pr merge:*)');
    for (const tool of ['Edit', 'Write', 'MultiEdit', 'NotebookEdit']) {
      expect(flags.tools).not.toContain(tool);
    }
  });

  it('grants every read command the matcher classifies as a read, and no mutating verb', () => {
    for (const role of ['reviewer', 'scout', 'investigator'] as const) {
      const { allowed } = roleToolFlagsOf({ role, isWindows: false });
      for (const grant of [
        'git fetch',
        'git rev-parse',
        'git ls-files',
        'git blame',
        'gh pr checks',
        'gh pr list',
        'gh issue list',
        'gh issue view',
        'gh run view',
        'gh repo view',
      ]) {
        expect(allowed, `${role} ${grant}`).toContain(`Bash(${grant}:*)`);
      }
      for (const verb of ['checkout', 'switch', 'stash', 'pull', 'clone']) {
        expect(allowed).not.toContain(`Bash(git ${verb}:*)`);
      }
      expect(allowed).not.toContain('Bash(git config:*)');
      expect(allowed).not.toContain('Bash(git tag:*)');
    }
  });

  it('gives the reviewer git diff and gh pr view and no write to the host', () => {
    const flags = roleToolFlagsOf({ role: 'reviewer', isWindows: false });
    expect(flags.tools).toEqual(['Read', 'Grep', 'Glob', 'Bash']);
    expect(flags.allowed).toContain('Bash(git diff:*)');
    expect(flags.allowed).toContain('Bash(gh pr view:*)');
    expect(flags.allowed).not.toContain('Bash(gh pr comment:*)');
    expect(flags.denied).toContain('Bash(gh pr comment:*)');
    expect(flags.denied).toContain('Bash(gh api* -X*)');
    expect(flags.denied).toContain('Bash(git commit:*)');
  });

  it('lets the git agent run history commands and never a raw push, an interactive rebase or the host', () => {
    const flags = roleToolFlagsOf({ role: 'git', isWindows: false });
    expect(flags.isGrantOnly).toBe(true);
    expect(flags.tools).toEqual(['Read', 'Grep', 'Glob', 'Bash']);
    for (const verb of ['commit', 'rebase', 'reset', 'cherry-pick', 'add']) {
      expect(flags.allowed).toContain(`Bash(git ${verb}:*)`);
    }
    expect(flags.allowed).toContain('Bash(git log:*)');
    expect(flags.allowed.some((grant) => /git push|gh pr merge|gh pr edit/.test(grant))).toBe(
      false,
    );
    expect(flags.denied).not.toContain('Bash(git commit:*)');
    expect(flags.denied).not.toContain('Bash(git rebase:*)');
    expect(flags.denied).toContain('Bash(git push:*)');
    expect(flags.denied).toContain('Bash(*--no-verify*)');
    expect(flags.denied).toContain('Bash(git rebase -i*)');
    expect(flags.denied).toContain('Bash(gh pr edit:*)');
    expect(flags.denied).toContain('Bash(gh pr merge:*)');
    expect(flags.denied).toContain('Bash(gh api* -X*)');
    for (const tool of ['Edit', 'Write', 'MultiEdit', 'NotebookEdit']) {
      expect(flags.tools).not.toContain(tool);
    }
  });

  it('lets a planner and an investigator read git history and never write it', () => {
    for (const role of ['planner', 'investigator'] as const) {
      const flags = roleToolFlagsOf({ role, isWindows: false });
      expect(flags.tools).toEqual(['Read', 'Grep', 'Glob', 'Bash']);
      for (const verb of ['diff', 'log', 'show', 'status', 'merge-base']) {
        expect(flags.allowed, `${role} git ${verb}`).toContain(`Bash(git ${verb}:*)`);
      }
      expect(
        flags.allowed.some((grant) => /git (commit|push|add|reset|checkout)/.test(grant)),
      ).toBe(false);
      expect(flags.denied).toContain('Bash(git push:*)');
      expect(flags.denied).toContain('Bash(git*--output*)');
    }
  });

  it('leaves a writer its tools and denies it the merge and the host', () => {
    const flags = roleToolFlagsOf({ role: 'implementer', isWindows: false });
    expect(flags.isGrantOnly).toBe(false);
    expect(flags.tools).toEqual([]);
    expect(flags.allowed).toEqual([]);
    expect(flags.denied).toContain('Bash(gh pr merge:*)');
    expect(flags.denied).toContain('Bash(gh pr comment:*)');
    expect(flags.denied).toContain('Bash(git push:*)');
    expect(flags.denied).not.toContain('Bash(git commit:*)');
  });

  it('never grants a role a merge or a raw push', () => {
    for (const role of AUTO_DELEGATION_ROLES) {
      const { allowed } = roleToolFlagsOf({ role, isWindows: false });
      expect(allowed.some((grant) => /gh pr merge|git push/.test(grant))).toBe(false);
    }
  });
});

const globOf = ({ pattern }: { readonly pattern: string }): RegExp => {
  const body = pattern.replace(/^Bash\(|\)$/g, '');
  const isPrefix = body.endsWith(':*');
  const source = (isPrefix ? body.slice(0, -2) : body)
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${source}${isPrefix ? '(?: .*)?' : ''}$`);
};

type RunParams = {
  readonly role: 'reviewer' | 'scribe' | 'git';
  readonly command: string;
};

const verdictOf = ({ role, command }: RunParams): 'deny' | 'allow' | 'ask' => {
  const flags = roleToolFlagsOf({ role, isWindows: false });
  if (flags.denied.some((pattern) => globOf({ pattern }).test(command))) {
    return 'deny';
  }
  return flags.allowed.some((pattern) => globOf({ pattern }).test(command)) ? 'allow' : 'ask';
};

describe('gh api through the flags', () => {
  it.each([
    'gh api repos/x/y/issues/1/comments -f body=hi',
    'gh api repos/x/y/issues/1/comments --field body=hi',
    'gh api graphql -f query=mutation{x}',
    'gh api -X POST repos/x/y/issues/1/comments',
    'gh api repos/x/y/pulls/1 --method PATCH',
    'gh api repos/x/y/issues --input body.json',
  ])('denies a reviewer: %s', (command) => {
    expect(verdictOf({ role: 'reviewer', command })).toBe('deny');
  });

  it('lets a reviewer GET a path', () => {
    expect(verdictOf({ role: 'reviewer', command: 'gh api repos/x/y/pulls/1' })).toBe('allow');
  });

  it('denies a graphql mutation to every read role', () => {
    for (const role of ['reviewer', 'scribe'] as const) {
      expect(
        verdictOf({
          role,
          command:
            'gh api graphql -f query=mutation{createCommitOnBranch(input:{branch:{branchName:"b"}}){commit{oid}}}',
        }),
      ).toBe('deny');
      expect(verdictOf({ role, command: 'gh api graphql --input q.json' })).toBe('deny');
    }
  });

  it('allows a GET of a contents path and a jq filter on a read role', () => {
    for (const role of ['reviewer', 'scribe'] as const) {
      expect(verdictOf({ role, command: 'gh api repos/x/y/contents/a.txt' })).toBe('allow');
      expect(verdictOf({ role, command: 'gh pr view 1 --json mergeable --jq .mergeable' })).toBe(
        'allow',
      );
    }
  });

  it('denies a merge by api to a role that holds a shell', () => {
    expect(verdictOf({ role: 'scribe', command: 'gh api -X PUT repos/x/y/pulls/1/merge' })).toBe(
      'deny',
    );
  });
});

describe('the only browser', () => {
  it.each(['scout', 'reviewer', 'implementer', 'git'] as const)(
    'denies a %s a second browser, the clipboard and system scripts',
    (role) => {
      const { denied } = roleToolFlagsOf({ role, isWindows: false });
      for (const command of [
        'osascript -e \'tell application "System Events" to keystroke "v"\'',
        'open https://acme.test',
        'open -a Safari https://acme.test',
        'pbcopy',
        'npx playwright open https://acme.test',
        'npx playwright test --headed',
        'pnpm exec playwright open https://acme.test',
        'node_modules/.bin/playwright codegen',
        'npx playwright@1.50.0 open https://acme.test',
        'npx playwright@1.50.0 codegen',
        'npx playwright@1.50.0 test --headed',
        'npx playwright@1.50.0 test orders.spec.ts --ui',
        'pnpm dlx playwright@latest test --debug',
        'npx playwright test orders.spec.ts --ui',
        'yarn playwright test --debug',
        '/usr/bin/open https://acme.test',
        'xdg-open https://acme.test',
      ]) {
        expect(
          denied.some((pattern) => globOf({ pattern }).test(command)),
          command,
        ).toBe(true);
      }
      for (const command of [
        'npx playwright test',
        'npx playwright test --update-snapshots',
        'npx playwright@1.50.0 test orders.spec.ts',
        'git log --grep "Run playwright without --headed"',
        'git log --grep "Run playwright tests without --headed"',
        'git log --grep "Fix playwright opening two pages"',
        'pnpm test',
        'openssl version',
      ]) {
        expect(
          denied.some((pattern) => globOf({ pattern }).test(command)),
          command,
        ).toBe(false);
      }
    },
  );
});

const PROTOCOL_RS = new URL(
  '../../../../apps/desktop/src-tauri/src/query_bridge/protocol.rs',
  import.meta.url,
);

type BridgeVerb = Readonly<{
  provider: string;
  verb: string;
  isRead: boolean;
}>;

const bridgeVerbs = (): ReadonlyArray<BridgeVerb> => {
  const source = readFileSync(PROTOCOL_RS, 'utf8');
  const catalog = source.slice(0, source.indexOf('#[cfg(test)]'));
  return [
    ...catalog.matchAll(
      /provider: "([a-z]+)",\s+verb: "([a-z-]+)",[^}]*?access: Access::(Read|Write|Publish)/g,
    ),
  ].map((match) => ({
    provider: match[1] ?? '',
    verb: match[2] ?? '',
    isRead: match[3] === 'Read',
  }));
};

const READ_ROLES = ['scout', 'reviewer', 'scribe', 'git'] as const;

const BROWSER_VERBS = ['tabs', 'page', 'console', 'controls'] as const;

const BROWSER_ACT_VERBS = ['click', 'type', 'choose', 'enter', 'attach', 'scroll', 'wait'] as const;

const BINS = ['"$GOODBOY_BIN"', '$GOODBOY_BIN'] as const;

type VerbParams = {
  readonly role: (typeof READ_ROLES)[number];
  readonly provider: string;
};

const isBrowserOffFor = ({ role, provider }: VerbParams): boolean =>
  provider === 'browser' && role !== 'scout' && role !== 'reviewer';

describe("the app's own query tool through the flags", () => {
  it('reads every verb of the bridge catalog', () => {
    expect(bridgeVerbs().length).toBeGreaterThan(40);
  });

  it.each(READ_ROLES)('lets a %s run every read verb, quoted or not, with no ask', (role) => {
    const flags = roleToolFlagsOf({ role, isWindows: false });
    for (const { provider, verb } of bridgeVerbs().filter(
      (entry) => entry.isRead && !isBrowserOffFor({ role, provider: entry.provider }),
    )) {
      for (const bin of ['"$GOODBOY_BIN"', '$GOODBOY_BIN']) {
        const command = `${bin} query ${provider} ${verb} --json`;
        expect(
          flags.denied.some((pattern) => globOf({ pattern }).test(command)),
          command,
        ).toBe(false);
        expect(
          flags.allowed.some((pattern) => globOf({ pattern }).test(command)),
          command,
        ).toBe(true);
      }
    }
    expect(flags.allowed).toContain('Bash("$GOODBOY_BIN" query github --help)');
  });

  it.each(READ_ROLES)('denies a %s every verb that writes or publishes', (role) => {
    const flags = roleToolFlagsOf({ role, isWindows: false });
    for (const { provider, verb } of bridgeVerbs().filter(
      (entry) =>
        !entry.isRead &&
        !(
          role === 'scout' &&
          entry.provider === 'browser' &&
          BROWSER_ACT_VERBS.some((act) => act === entry.verb)
        ),
    )) {
      for (const bin of ['"$GOODBOY_BIN"', '$GOODBOY_BIN']) {
        const command = `${bin} query ${provider} ${verb} --body x`;
        expect(
          flags.denied.some((pattern) => globOf({ pattern }).test(command)),
          command,
        ).toBe(true);
      }
    }
  });

  it('leaves a writer without a grant of the query tool', () => {
    for (const role of ['implementer', 'tester'] as const) {
      expect(
        roleToolFlagsOf({ role, isWindows: false }).allowed.some((grant) =>
          grant.includes('query'),
        ),
      ).toBe(false);
    }
  });
});

describe('the lent browser tab through the flags', () => {
  it.each(['scout', 'reviewer'] as const)('lets a %s read a lent tab, quoted or not', (role) => {
    const flags = roleToolFlagsOf({ role, isWindows: false });
    for (const bin of BINS) {
      for (const verb of BROWSER_VERBS) {
        const command = `${bin} query browser ${verb} --tab t1`;
        expect(
          flags.denied.some((pattern) => globOf({ pattern }).test(command)),
          command,
        ).toBe(false);
        expect(
          flags.allowed.some((pattern) => globOf({ pattern }).test(command)),
          command,
        ).toBe(true);
      }
    }
    expect(flags.allowed).toContain('Bash("$GOODBOY_BIN" query browser --help)');
  });

  it.each(['planner', 'investigator', 'scribe', 'git', 'implementer', 'tester', 'docs'] as const)(
    'grants a %s no browser verb and denies it every one',
    (role) => {
      const flags = roleToolFlagsOf({ role, isWindows: false });
      expect(flags.allowed.some((grant) => grant.includes('query browser'))).toBe(false);
      for (const bin of BINS) {
        for (const verb of [...BROWSER_VERBS, ...BROWSER_ACT_VERBS]) {
          const command = `${bin} query browser ${verb} --tab t1`;
          expect(
            flags.denied.some((pattern) => globOf({ pattern }).test(command)),
            command,
          ).toBe(true);
        }
        expect(
          flags.denied.some((pattern) => globOf({ pattern }).test(`${bin} query browser --help`)),
        ).toBe(true);
      }
    },
  );

  it('keeps the browser verbs read-only for the reviewer', () => {
    const { allowed } = roleToolFlagsOf({ role: 'reviewer', isWindows: false });
    const granted = allowed.filter((grant) => grant.includes('query browser'));
    expect(granted.length).toBeGreaterThan(0);
    for (const grant of granted) {
      expect(grant).toMatch(/query browser (tabs|page|console|controls|--help)/);
    }
  });

  it('lets only a scout click, type, choose, press Enter, attach, scroll and wait', () => {
    const scout = roleToolFlagsOf({ role: 'scout', isWindows: false });
    for (const bin of BINS) {
      for (const verb of BROWSER_ACT_VERBS) {
        const command = `${bin} query browser ${verb} --tab t1`;
        expect(
          scout.denied.some((pattern) => globOf({ pattern }).test(command)),
          command,
        ).toBe(false);
        expect(
          scout.allowed.some((pattern) => globOf({ pattern }).test(command)),
          command,
        ).toBe(true);
      }
    }
  });

  it('denies the reviewer every acting verb and grants it controls', () => {
    const reviewer = roleToolFlagsOf({ role: 'reviewer', isWindows: false });
    for (const bin of BINS) {
      for (const verb of BROWSER_ACT_VERBS) {
        const command = `${bin} query browser ${verb} --tab t1`;
        expect(
          reviewer.denied.some((pattern) => globOf({ pattern }).test(command)),
          command,
        ).toBe(true);
        expect(
          reviewer.allowed.some((pattern) => globOf({ pattern }).test(command)),
          command,
        ).toBe(false);
      }
    }
  });
});

describe('git writes through the flags', () => {
  it.each([
    'git diff --output=out.txt',
    'git log --output out.txt',
    'git show HEAD --output=a',
    'git branch newname',
    'git branch -d old',
    'git branch --force x y',
  ])('denies a read role: %s', (command) => {
    expect(verdictOf({ role: 'reviewer', command })).not.toBe('allow');
    expect(verdictOf({ role: 'scribe', command })).not.toBe('allow');
  });

  it.each([
    'git branch',
    'git branch -a',
    'git branch -vv',
    'git branch --show-current',
    'git branch --list feat/*',
    'git branch --contains abc123',
    'git diff HEAD~1',
  ])('allows a read role: %s', (command) => {
    expect(verdictOf({ role: 'reviewer', command })).toBe('allow');
  });
});

describe('the Auto prompt', () => {
  it('prints one row per job with its set, and the sets', () => {
    const prompt = buildAutoSystemPrompt({});
    for (const job of AUTO_JOBS) {
      expect(prompt).toContain(`- ${job} (${JOBS[job].set}): `);
    }
    expect(prompt).toContain('SETS. read: read, search, run checks');
    expect(prompt).not.toContain('rewriter');
  });
});

describe('the git job through the flags', () => {
  it.each([
    'git branch -D old-branch',
    'git branch -m old new',
    'git rebase origin/main',
    'git reset --hard HEAD~2',
    'git revert abc123',
    'git stash',
  ])('lets it run: %s', (command) => {
    expect(verdictOf({ role: 'git', command })).toBe('allow');
  });

  it.each([
    'git push origin --delete old-branch',
    'git push --force-with-lease origin ak/x',
    'git rebase -i HEAD~3',
    'git commit --no-verify -m x',
    'gh pr close 12',
    'gh pr edit 12 --base main',
  ])('denies it: %s', (command) => {
    expect(verdictOf({ role: 'git', command })).toBe('deny');
  });
});
