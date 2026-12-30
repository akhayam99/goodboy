// @vitest-environment node
import { NO_ONCE_LIMITS } from '@goodboy/core/permissions';
import { brandId, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toolKind } from '../chat/utils/toolKind';
import { transcriptEntriesOf } from '../companion/actions/transcriptOf';
import { phoneRequestOf } from '../companion/projections/phoneRequestOf';
import { workingPhraseOf } from '../live-state/workingPhraseOf';
import { requestToReadOf } from './commandText/requestToReadOf';
import { permissionAskTitleOf } from './permissionAskTitleOf';
import { permissionSubjectOf } from './permissionSubjectOf';
import { requestedCallOf } from './requestedCallOf';
import { describeRule } from './utils/describeRule';

beforeEach(() => {
  vi.stubGlobal('navigator', {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each(['Bash', 'PowerShell'])('an ask of %s on Windows reads as a command', (toolName) => {
  const input = { command: 'git status', description: 'Look', timeout: 5000 };

  it('in its title, its text and its line in the chat', () => {
    expect(permissionAskTitleOf({ asker: 'The Scout', toolName })).toBe(
      'The Scout wants to run a command',
    );
    expect(requestedCallOf({ toolName, input })).toBe('git status');
    expect(permissionSubjectOf({ toolName, input })).toBe('git status');
    expect(requestToReadOf({ toolName, input })).toMatchObject({
      text: 'git status',
      runNote: 'Runs with a timeout of 5s.',
      isOutsideSandbox: false,
    });
    expect(toolKind({ toolName })).toBe('command');
  });

  it('with the warning when it leaves the sandbox, and whole when a field is unknown', () => {
    const outside = { command: 'git status', dangerouslyDisableSandbox: true };
    expect(requestToReadOf({ toolName, input: outside }).isOutsideSandbox).toBe(true);
    const odd = { command: 'git status', stdin: 'Remove-Item keep' };
    expect(requestToReadOf({ toolName, input: odd }).text).toContain('Remove-Item keep');
  });

  it('on the phone', () => {
    const limits = NO_ONCE_LIMITS;
    const request = { toolName, input: { command: 'git status' }, folder: null, limits };
    expect(phoneRequestOf(request)).toEqual({ text: 'git status', isWhole: true });
  });

  it('in the transcript of the phone', () => {
    const [entry] = transcriptEntriesOf({
      events: [
        {
          kind: 'tool_call_start',
          runId: brandId<ProviderRunId>({ value: 'run-1' }),
          toolUseId: 'tool-1',
          toolName,
          input,
          at: brandId<IsoDateTime>({ value: '2026-12-29T10:00:00.000Z' }),
        },
      ],
    });
    expect(entry).toMatchObject({ kind: 'tool', summary: 'git status' });
  });

  it('in the live line', () => {
    const tool = { name: toolName, command: 'pnpm test retry', path: null };
    expect(workingPhraseOf({ tool, project: null })).toBe('Running pnpm test retry');
  });
});

describe('a rule of PowerShell', () => {
  it('names its shell, since a rule of Bash never reaches it', () => {
    const argsMatcher = 'git status *';
    expect(describeRule({ pattern: { tool: 'Bash', argsMatcher } })).toBe(
      'Commands starting with "git status"',
    );
    expect(describeRule({ pattern: { tool: 'PowerShell', argsMatcher } })).toBe(
      'PowerShell commands starting with "git status"',
    );
    expect(describeRule({ pattern: { tool: 'PowerShell' } })).toBe('Any PowerShell command');
  });
});

describe('the live line of a Windows command', () => {
  it.each([
    ['git.exe status', 'Running git'],
    ['pnpm.cmd run build', 'Running pnpm run build'],
    ['PNPM.BAT run build', 'Running PNPM'],
    ['acme.com. --all', 'Running acme'],
    ['Set-Location app; pnpm test', 'Running pnpm test'],
    ["$env:NODE_ENV = 'test'; pnpm test", 'Running pnpm test'],
    ["$env:TOKEN='abc'; gh auth login", 'Running gh'],
    ['powershell.exe -NoProfile -Command "pnpm lint"', 'Running pnpm lint'],
    ['& "C:\\Program Files\\Acme\\acme.exe" --all', 'Running acme'],
    ['C:\\tools\\acme.exe --all', 'Running acme'],
  ])('%s reads %s', (command, phrase) => {
    const tool = { name: 'PowerShell', command, path: null };
    expect(workingPhraseOf({ tool, project: null })).toBe(phrase);
  });
});

describe('a Windows path on the phone', () => {
  it.each(['C:\\work\\ledger-core\\a.md', 'C:\\Users\\acme\\notes.md'])(
    '%s is never said to be in the folder of the run',
    (file_path) => {
      const folder = { path: 'C:\\work\\ledger-core', name: 'ledger-core' };
      const input = { file_path };
      const request = phoneRequestOf({ toolName: 'Read', input, folder, limits: NO_ONCE_LIMITS });
      expect(request.text).not.toContain('[ledger-core]');
      expect(request.isWhole).toBe(false);
    },
  );
});

describe('on a Mac and on Linux', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' });
  });

  it('a tool called PowerShell reads as a tool of its own, as before', () => {
    const toolName = 'PowerShell';
    const input = { command: 'git status' };
    expect(permissionAskTitleOf({ asker: 'The Scout', toolName })).toBe(
      'The Scout wants to run PowerShell',
    );
    expect(requestedCallOf({ toolName, input })).toBeNull();
    expect(toolKind({ toolName })).toBe('other');
    expect(describeRule({ pattern: { tool: toolName, argsMatcher: 'git *' } })).toBe(
      'PowerShell(git *)',
    );
  });

  it.each([
    ['./acme.com --all', 'Running acme.com'],
    ['PNPM run build', 'Running PNPM'],
    ['pwsh -c "pnpm lint"', 'Running pwsh'],
    ['Set-Location app; pnpm test', 'Running Set-Location'],
  ])('%s reads %s, as before', (command, phrase) => {
    expect(workingPhraseOf({ tool: { name: 'Bash', command, path: null }, project: null })).toBe(
      phrase,
    );
  });
});
