import { describe, expect, it } from 'vitest';
import { hopelessAskFactOf } from './hopelessAskFactOf';
import type { AutoJobName } from './jobs';

const MOUNTS = ['/work/ledger-core-wt'];

type AskParams = {
  readonly job: AutoJobName | null;
  readonly command: string;
};

const factOf = ({ job, command }: AskParams): string | null =>
  hopelessAskFactOf({
    job,
    toolName: 'Bash',
    input: { command },
    mountRoots: MOUNTS,
    isWindows: false,
  });

describe('hopelessAskFactOf', () => {
  it('sends the branch of a git agent to the Lead, because the app opens folders', () => {
    const command = '"$GOODBOY_BIN" query mount fork --mount mount-1 --branch ak/retry-cap';

    expect(factOf({ job: 'git', command })).toContain('Send a mount block');
  });

  it('names the one part of a line that the job may not run', () => {
    const command = [
      'git branch -m ak/old ak/new',
      'git config --get-regexp "branch|remote"',
      'curl https://example.test',
    ];

    expect(factOf({ job: 'git', command: command.join(' && ') })).toContain(
      '`curl https://example.test`',
    );
    expect(factOf({ job: 'git', command: command.slice(0, 2).join(' && ') })).toContain(
      'one command at a time',
    );
  });

  it('reads a redirect as a piece of its command', () => {
    for (const redirect of ['2>&1', '&> out.txt', '>& out.txt']) {
      const command = `curl https://example.test ${redirect} | tail -5`;
      expect(factOf({ job: 'git', command }), redirect).toContain(
        `\`curl https://example.test ${redirect}\``,
      );
    }
    expect(factOf({ job: 'implementer', command: 'pnpm test 2>&1 & git push' })).toContain(
      '`git push`',
    );
  });

  it('refuses a push inside a line for every job', () => {
    for (const job of ['git', 'implementer', 'scout'] as const) {
      expect(factOf({ job, command: 'git status && git push origin ak/retry' }), job).toContain(
        '`git push origin ak/retry`',
      );
    }
  });

  it('leaves to the person what a yes can still reach', () => {
    expect(factOf({ job: 'implementer', command: 'docker compose up' })).toBeNull();
    expect(factOf({ job: null, command: 'docker compose up' })).toBeNull();
    expect(
      hopelessAskFactOf({
        job: 'scribe',
        toolName: 'Read',
        input: { file_path: '/work/pictures/before.png' },
        mountRoots: MOUNTS,
        isWindows: false,
      }),
    ).toBeNull();
  });

  it('refuses a file change of a job that changes no file', () => {
    const ask = { toolName: 'Edit', input: { file_path: '/a' }, mountRoots: MOUNTS };

    expect(hopelessAskFactOf({ ...ask, job: 'scout', isWindows: false })).toContain(
      'does not have Edit',
    );
    expect(hopelessAskFactOf({ ...ask, job: 'implementer', isWindows: false })).toBeNull();
  });
});
