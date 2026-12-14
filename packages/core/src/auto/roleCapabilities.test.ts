import { describe, expect, it } from 'vitest';
import { buildAutoSystemPrompt } from './prompt';
import {
  AUTO_CAPABILITIES,
  AUTO_CAPABILITY_SUMMARY,
  AUTO_ROLE_CAPABILITIES,
  roleHasCapability,
  roleToolFlagsOf,
  rolesWithCapabilityOf,
} from './roleCapabilities';
import { AUTO_DELEGATION_ROLES, isAutoRoleStartable } from './roles';

describe('the role capability table', () => {
  it('gives every role the reading it needs and no role a merge', () => {
    for (const role of AUTO_DELEGATION_ROLES) {
      expect(roleHasCapability({ role, capability: 'readFiles' })).toBe(true);
      expect(roleHasCapability({ role, capability: 'search' })).toBe(true);
      expect(roleHasCapability({ role, capability: 'merge' })).toBe(false);
    }
  });

  it('lets only the roles that change code edit, commit and run checks', () => {
    const writers = ['implementer', 'tester', 'docs', 'ci-fixer', 'rewriter'];
    for (const capability of ['editFiles', 'runChecks', 'commit', 'pushBranch'] as const) {
      expect(
        AUTO_DELEGATION_ROLES.filter((role) => roleHasCapability({ role, capability })),
      ).toEqual(AUTO_DELEGATION_ROLES.filter((role) => writers.includes(role)));
    }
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
  it('gives the scribe a shell that runs gh pr comment and gh pr edit and cannot edit files', () => {
    const flags = roleToolFlagsOf({ role: 'scribe' });
    expect(flags.isGrantOnly).toBe(true);
    expect(flags.tools).toEqual(['Read', 'Grep', 'Glob', 'Bash']);
    expect(flags.allowed).toContain('Bash(gh pr comment:*)');
    expect(flags.allowed).toContain('Bash(gh pr edit:*)');
    expect(flags.allowed).toContain('Bash(gh api graphql:*)');
    expect(flags.denied).toContain('Bash(git push:*)');
    expect(flags.denied).toContain('Bash(git commit:*)');
    expect(flags.denied).toContain('Bash(gh pr merge:*)');
    expect(flags.denied).not.toContain('Bash(gh pr comment:*)');
    for (const tool of ['Edit', 'Write', 'MultiEdit', 'NotebookEdit']) {
      expect(flags.tools).not.toContain(tool);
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

  it('keeps a planner without a shell', () => {
    const flags = roleToolFlagsOf({ role: 'planner' });
    expect(flags.tools).toEqual(['Read', 'Grep', 'Glob']);
    expect(flags.allowed).toEqual([]);
    expect(flags.denied).toEqual([]);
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
      expect(allowed.some((grant) => /merge|git push/.test(grant))).toBe(false);
    }
  });
});

const globOf = ({ pattern }: { readonly pattern: string }): RegExp => {
  const body = pattern.replace(/^Bash\(|\)$/g, '');
  const source = body
    .replace(/:\*$/, ' *')
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${source}`);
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

  it('lets a scribe resolve a thread and denies it a merge by api', () => {
    expect(
      verdictOf({
        role: 'scribe',
        command:
          'gh api graphql -f query=mutation{resolveReviewThread(input:{threadId:"t"}){thread{id}}}',
      }),
    ).toBe('allow');
    expect(verdictOf({ role: 'scribe', command: 'gh api -X PUT repos/x/y/pulls/1/merge' })).toBe(
      'deny',
    );
    expect(
      verdictOf({ role: 'scribe', command: 'gh api repos/x/y/contents/a.txt -f content=x' }),
    ).toBe('deny');
  });
});

describe('the Auto prompt', () => {
  it('prints the capability table grouped by capability with the roles that hold it', () => {
    const prompt = buildAutoSystemPrompt({});
    expect(prompt).toContain('ROLE CAPABILITIES');
    expect(prompt).toContain(
      '- editFiles, runChecks, commit, pushBranch: implementer, tester, docs, ci-fixer',
    );
    expect(prompt).toContain('writeToHost (gh pr edit/comment, thread replies): scribe');
    expect(prompt).toMatch(/readCommands \([^)]*gh pr view[^)]*\): scout, reviewer, implementer/);
    expect(prompt).not.toContain('rewriter');
  });
});
