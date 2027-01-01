import { describe, expect, it } from 'vitest';
import { childAskCallOf, childAskVerdictOf, isSecretPath } from './childAskVerdictOf';
import fixture from './secret-name.fixture.json';
import { hopelessAskFactOf } from './hopelessAskFactOf';

const mountRoots = ['C:\\work\\ledger-core'];

describe('a PowerShell ask of a child', () => {
  it('reads as its command', () => {
    const input = { command: 'git status', description: 'Look' };
    expect(childAskCallOf({ toolName: 'PowerShell', input, isWindows: true })).toBe('git status');
  });

  it('never counts as granted because the role may run the same words in Bash', () => {
    const ask = {
      job: 'scout',
      input: { command: 'git status' },
      mountRoots,
      isWindows: true,
    } as const;
    expect(childAskVerdictOf({ ...ask, toolName: 'Bash' }).kind).toBe('row');
    expect(childAskVerdictOf({ ...ask, toolName: 'PowerShell' }).kind).toBe('card');
    expect(hopelessAskFactOf({ ...ask, toolName: 'PowerShell' })).toBe(
      'The scout job does not have PowerShell. Give that part to the job that has it.',
    );
  });

  it('is stopped by what a writing role may never do in Bash', () => {
    const input = { command: 'git push origin main' };
    const ask = {
      job: 'implementer',
      toolName: 'PowerShell',
      input,
      mountRoots,
      isWindows: true,
    } as const;
    expect(hopelessAskFactOf(ask)).toContain('`git push origin main`');
    expect(hopelessAskFactOf({ ...ask, input: { command: 'pnpm test' } })).toBeNull();
  });
});

describe('a secret path on Windows', () => {
  it.each([
    '/home/acme/.ssh/id_rsa',
    'C:\\Users\\acme\\.ssh\\id_rsa',
    'C:\\Users\\acme\\.SSH\\known_hosts',
    'C:/work/ledger-core/.env.local',
    'C:\\work\\ledger-core\\server.PEM',
    'C:\\Users\\acme\\keys\\id_rsa.',
    'C:\\Users\\acme\\keys\\id_rsa::$DATA',
    'C:\\Users\\acme\\.ssh.\\config',
    'C:\\Users\\acme\\.aws \\config',
    'C:\\work\\ledger-core\\server.pem ',
    'C:/work/ledger-core/server.pem. .',
    '/work/ledger-core/note:server.pem',
    'C:\\work\\ledger-core\\ENV~1',
    'C:\\work\\ledger-core\\CREDEN~1.JSO',
    'C:/Users/acme/SSH~1/config',
  ])('%s is told apart in every spelling', (path) => {
    expect(isSecretPath({ path, isWindows: true })).toBe(true);
  });

  it.each([
    '/work/ledger-core/src/env.ts',
    'C:\\work\\ledger-core\\src\\key.ts',
    'C:\\work\\ledger-core\\notes~.md',
  ])('%s is a plain file', (path) => {
    expect(isSecretPath({ path, isWindows: true })).toBe(false);
  });
});

describe('a secret name', () => {
  it.each([true, false])('reads as in the list the Rust side is tested against', (isWindows) => {
    const isSecret = (name: string): boolean =>
      isSecretPath({ path: `/work/ledger-core/${name}`, isWindows });

    expect(fixture.secret.filter((name) => !isSecret(name))).toEqual([]);
    expect(fixture.plain.filter(isSecret)).toEqual([]);
  });
});

describe('a secret path on a Mac and on Linux', () => {
  it.each([
    '/home/rowan/.ssh/id_rsa',
    '/home/rowan/.SSH/config',
    '/work/ledger-core/.env.local',
    '/work/server.pem',
    '/work/ledger-core/server.PEM',
  ])('%s is told apart', (path) => {
    expect(isSecretPath({ path, isWindows: false })).toBe(true);
  });

  it.each([
    '/work/ledger-core/src/note:server.pem.ts',
    '/work/ledger-core/id_rsa.',
    '/work/ledger-core/ENV~1',
  ])('%s stays a plain file, as before', (path) => {
    expect(isSecretPath({ path, isWindows: false })).toBe(false);
  });
});
