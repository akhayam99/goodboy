import { describe, expect, it } from 'vitest';
import { childAskVerdictOf } from './childAskVerdictOf';

const MOUNTS = ['/work/payments-api-wt', '/work/notify-relay-wt'];

describe('childAskVerdictOf', () => {
  it('grants a read outside the mounts and says so', () => {
    const verdict = childAskVerdictOf({
      job: 'scout',
      toolName: 'Read',
      input: { file_path: '/work/ledger-core/src/total.ts' },
      mountRoots: MOUNTS,
      isWindows: false,
    });
    expect(verdict.kind).toBe('read');
  });

  it('never grants a read inside the mounts, a relative path or a secret path', () => {
    const asks = [
      { file_path: '/work/payments-api-wt/src/a.ts' },
      { file_path: 'src/a.ts' },
      { file_path: '/home/robin/.ssh/id_ed25519' },
      { path: '/work/ledger-core/.env.local' },
    ];
    for (const input of asks) {
      expect(
        childAskVerdictOf({
          job: 'scout',
          toolName: 'Grep',
          input,
          mountRoots: MOUNTS,
          isWindows: false,
        }).kind,
      ).toBe('card');
    }
  });

  it('reads a windows path as the place it is', () => {
    const kindOf = (file_path: string) =>
      childAskVerdictOf({
        job: 'scout',
        toolName: 'Read',
        input: { file_path },
        mountRoots: ['C:\\work\\payments-api-wt'],
        isWindows: true,
      }).kind;
    expect(kindOf('C:\\work\\ledger-core\\src\\total.ts')).toBe('read');
    expect(kindOf('C:\\work\\payments-api-wt-old\\a.ts')).toBe('read');
    expect(kindOf('c:/Work/payments-api-wt/src/a.ts')).toBe('card');
    expect(kindOf('src\\a.ts')).toBe('card');
    expect(kindOf('C:\\Users\\Rowan Vale\\.ssh\\id_ed25519')).toBe('card');
  });

  it('covers the git job history commands, a sibling worktree and branch delete', () => {
    const commands = [
      'git branch -D ak/old-spike',
      'git -C /work/notify-relay-wt status',
      'git -C /work/payments-api-wt rebase main',
      'git branch -m ak/old ak/new',
    ];
    for (const command of commands) {
      const verdict = childAskVerdictOf({
        job: 'git',
        toolName: 'Bash',
        input: { command },
        mountRoots: MOUNTS,
        isWindows: false,
      });
      expect(verdict.kind, command).toBe('row');
    }
  });

  it('sends a path that is not a mount, a worktree removal and a chained read to a card', () => {
    const commands = [
      'git -C /work/payments-api-wt-other status',
      'git worktree remove --force /work/payments-api-old',
      'git -C /work/notify-relay-wt status && git -C /work/payments-api-wt log',
    ];
    for (const command of commands) {
      const verdict = childAskVerdictOf({
        job: 'git',
        toolName: 'Bash',
        input: { command },
        mountRoots: MOUNTS,
        isWindows: false,
      });
      expect(verdict.kind, command).toBe('card');
    }
  });

  it('answers a graphql read with the bridge commands and never runs it', () => {
    const verdict = childAskVerdictOf({
      job: 'scout',
      toolName: 'Bash',
      input: { command: 'gh api graphql -f query=@threads.graphql' },
      mountRoots: MOUNTS,
      isWindows: false,
    });
    expect(verdict.kind).toBe('bridge');
    expect('fact' in verdict ? verdict.fact : '').toContain('`pr-comments`');
  });

  it('sends a force push, a push, a chained command and another job to a card', () => {
    const asks = [
      { job: 'git', command: 'git push --force origin ak/spike' },
      { job: 'git', command: 'git push origin ak/spike' },
      { job: 'git', command: 'git rebase main && git push' },
      { job: 'implementer', command: 'git push --force-with-lease origin ak/spike' },
      { job: 'implementer', command: 'git branch -D ak/old-spike' },
    ] as const;
    for (const { job, command } of asks) {
      expect(
        childAskVerdictOf({
          job,
          toolName: 'Bash',
          input: { command },
          mountRoots: MOUNTS,
          isWindows: false,
        }).kind,
        command,
      ).toBe('card');
    }
  });
});
