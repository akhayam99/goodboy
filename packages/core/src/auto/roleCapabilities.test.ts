import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildAutoSystemPrompt } from './prompt';
import {
  AUTO_CAPABILITIES,
  AUTO_CAPABILITY_SUMMARY,
  AUTO_ROLE_CAPABILITIES,
  roleHasCapability,
  rolesWithCapabilityOf,
} from './roleCapabilities';
import { roleToolFlagsOf } from './roleToolFlags';
import { AUTO_DELEGATION_ROLES, isAutoRoleStartable } from './roles';

describe('the role capability table', () => {
  it('gives every role the reading it needs and no role a merge', () => {
    for (const role of AUTO_DELEGATION_ROLES) {
      expect(roleHasCapability({ role, capability: 'readFiles' })).toBe(true);
      expect(roleHasCapability({ role, capability: 'search' })).toBe(true);
      expect(roleHasCapability({ role, capability: 'merge' })).toBe(false);
    }
  });

  it('lets only the roles that change code edit and run checks', () => {
    const writers = ['implementer', 'tester', 'docs', 'ci-fixer', 'rewriter'];
    for (const capability of ['editFiles', 'runChecks'] as const) {
      expect(
        AUTO_DELEGATION_ROLES.filter((role) => roleHasCapability({ role, capability })),
      ).toEqual(AUTO_DELEGATION_ROLES.filter((role) => writers.includes(role)));
    }
  });

  it('lets the writers and the git agent commit and push, and only the git agent move a branch', () => {
    const committers = ['implementer', 'tester', 'docs', 'ci-fixer', 'rewriter', 'git'];
    for (const capability of ['commit', 'pushBranch'] as const) {
      expect(
        AUTO_DELEGATION_ROLES.filter((role) => roleHasCapability({ role, capability })),
      ).toEqual(AUTO_DELEGATION_ROLES.filter((role) => committers.includes(role)));
    }
    for (const capability of [
      'retargetPullRequest',
      'closePullRequest',
      'deleteRemoteBranch',
    ] as const) {
      expect(rolesWithCapabilityOf({ capability })).toEqual(['git']);
    }
  });

  it('gives the git agent history and a push through the app and no file edit', () => {
    expect(AUTO_ROLE_CAPABILITIES.git).toEqual([
      'readFiles',
      'search',
      'readCommands',
      'commit',
      'pushBranch',
      'retargetPullRequest',
      'closePullRequest',
      'deleteRemoteBranch',
    ]);
    expect(roleHasCapability({ role: 'git', capability: 'editFiles' })).toBe(false);
    expect(roleHasCapability({ role: 'git', capability: 'runChecks' })).toBe(false);
    expect(roleHasCapability({ role: 'git', capability: 'writeToHost' })).toBe(false);
  });

  it('gives the scribe the host and the reading and nothing that writes code', () => {
    expect(AUTO_ROLE_CAPABILITIES.scribe).toEqual([
      'readFiles',
      'search',
      'readCommands',
      'writeToHost',
    ]);
    expect(rolesWithCapabilityOf({ capability: 'writeToHost' })).toEqual(['scribe']);
  });

  it('lets the reviewer and the scout read commands and nothing else', () => {
    for (const role of ['reviewer', 'scout'] as const) {
      expect(AUTO_ROLE_CAPABILITIES[role]).toEqual(['readFiles', 'search', 'readCommands']);
    }
  });

  it('names every capability once in the summary', () => {
    expect(Object.keys(AUTO_CAPABILITY_SUMMARY)).toEqual([...AUTO_CAPABILITIES]);
  });

  it('never lists a role Auto cannot start', () => {
    for (const capability of AUTO_CAPABILITIES) {
      for (const role of rolesWithCapabilityOf({ capability })) {
        expect(isAutoRoleStartable({ role })).toBe(true);
      }
    }
  });
});

describe('the tool flags of a role', () => {
  it('gives the scribe a read-only shell and no write to the host', () => {
    const flags = roleToolFlagsOf({ role: 'scribe' });
    expect(flags.isGrantOnly).toBe(true);
    expect(flags.tools).toEqual(['Read', 'Grep', 'Glob', 'Bash']);
    expect(flags.allowed).toEqual(roleToolFlagsOf({ role: 'reviewer' }).allowed);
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
      const { allowed } = roleToolFlagsOf({ role });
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
    const flags = roleToolFlagsOf({ role: 'reviewer' });
    expect(flags.tools).toEqual(['Read', 'Grep', 'Glob', 'Bash']);
    expect(flags.allowed).toContain('Bash(git diff:*)');
    expect(flags.allowed).toContain('Bash(gh pr view:*)');
    expect(flags.allowed).not.toContain('Bash(gh pr comment:*)');
    expect(flags.denied).toContain('Bash(gh pr comment:*)');
    expect(flags.denied).toContain('Bash(gh api* -X*)');
    expect(flags.denied).toContain('Bash(git commit:*)');
  });

  it('lets the git agent run history commands and never a raw push, an interactive rebase or the host', () => {
    const flags = roleToolFlagsOf({ role: 'git' });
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
      const flags = roleToolFlagsOf({ role });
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
    const flags = roleToolFlagsOf({ role: 'implementer' });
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
      const { allowed } = roleToolFlagsOf({ role });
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
  readonly role: 'reviewer' | 'scribe';
  readonly command: string;
};

const verdictOf = ({ role, command }: RunParams): 'deny' | 'allow' | 'ask' => {
  const flags = roleToolFlagsOf({ role });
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

describe("the app's own query tool through the flags", () => {
  it('reads every verb of the bridge catalog', () => {
    expect(bridgeVerbs().length).toBeGreaterThan(40);
  });

  it.each(READ_ROLES)('lets a %s run every read verb, quoted or not, with no ask', (role) => {
    const flags = roleToolFlagsOf({ role });
    for (const { provider, verb } of bridgeVerbs().filter((entry) => entry.isRead)) {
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
    const flags = roleToolFlagsOf({ role });
    for (const { provider, verb } of bridgeVerbs().filter((entry) => !entry.isRead)) {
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
      expect(roleToolFlagsOf({ role }).allowed.some((grant) => grant.includes('query'))).toBe(
        false,
      );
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
  it('prints the capability table grouped by capability with the roles that hold it', () => {
    const prompt = buildAutoSystemPrompt({});
    expect(prompt).toContain('ROLE CAPABILITIES');
    expect(prompt).toContain('- editFiles, runChecks: implementer, tester, docs, ci-fixer');
    expect(prompt).toContain('- commit, pushBranch: implementer, tester, docs, ci-fixer, git');
    expect(prompt).toContain('writeToHost: scribe');
    expect(prompt).toMatch(
      /readCommands \([^)]*gh pr view[^)]*\): scout, planner, investigator, reviewer, implementer/,
    );
    expect(prompt).not.toContain('rewriter');
  });
});
