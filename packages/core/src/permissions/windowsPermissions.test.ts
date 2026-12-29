import { describe, expect, it } from 'vitest';
import { exactGrantOf } from './exactGrantOf';
import { parseToolPattern } from './matcher';
import { NO_ONCE_LIMITS, onceReachOf } from './onceReachOf';
import { oncePatternText, prefixRuleFor, toolClassOf } from './permissionActionPatterns';
import { ruleRefusalOf } from './ruleRefusalOf';

type CommandParams = {
  readonly command: string;
};

const powerShell = ({ command }: CommandParams) =>
  prefixRuleFor({ toolName: 'PowerShell', input: { command } });

describe('an ask whose target can not be read', () => {
  it.each([
    ['Read', {}],
    ['Read', { file_path: 'README.md' }],
    ['Read', { file_path: 'docs/notes.md' }],
    ['Read', { file_path: '\\\\harborline\\share\\a.md' }],
    ['Read', { file_path: '//harborline/share/a.md' }],
    ['Read', { file_path: 'C:\\notes.md' }],
    ['Grep', { pattern: 'x' }],
    ['Grep', { pattern: 'x', path: 'src' }],
    ['Glob', { pattern: '*', path: '/' }],
    ['Glob', { pattern: '*', path: 'C:\\' }],
    ['Edit', {}],
    ['NotebookEdit', { file_path: 7 }],
    ['Bash', {}],
    ['PowerShell', { command: 7 }],
  ])('%s of %j never gets a saved rule', (toolName, input) => {
    const rule = prefixRuleFor({ toolName, input });
    expect(rule.isSavable).toBe(false);
    expect(rule.sessionPattern).toBe(rule.pattern);
  });

  it.each(['README.md', 'docs/notes.md', '.env', '~/notes.md', '..\\notes.md'])(
    'Read of the relative path %s is allowed as that file, not as a pattern',
    (path) => {
      const grant = oncePatternText({ toolName: 'Read', input: { file_path: path } });
      expect(exactGrantOf({ grant: grant ?? '' })).toEqual({
        tool: 'Read',
        field: 'file_path',
        value: path,
      });
    },
  );

  it.each([
    ['Glob', { pattern: '*', path: 'C:\\' }],
    ['Glob', { pattern: '*', path: 'c:/' }],
    ['Grep', { pattern: 'x', path: '\\\\?\\C:\\' }],
    ['Grep', { pattern: 'x', path: 'C:\\work\\..' }],
  ])('%s of the whole drive %j is allowed for that call alone', (toolName, input) => {
    const grant = oncePatternText({ toolName, input });
    expect(exactGrantOf({ grant: grant ?? '' })?.field).toBe('*');
  });
});

describe('PowerShell as a command tool', () => {
  it('is a shell, and saves a rule for the asked command only', () => {
    expect(toolClassOf({ toolName: 'PowerShell' })).toBe('shell');
    const rule = powerShell({ command: 'git status --short' });
    expect(rule.pattern).toEqual({ tool: 'PowerShell', argsMatcher: 'git status *' });
    expect(rule.label).toBe('Always allow "git status"');
    expect(rule.isSavable).toBe(true);
  });

  it.each([
    ['Get-ChildItem -Recurse', 'Get-ChildItem *'],
    ['GIT.EXE push origin', 'GIT.EXE push *'],
    ['npm.cmd run build', 'npm.cmd run *'],
  ])('reads the words of %s', (command, argsMatcher) => {
    expect(powerShell({ command }).pattern.argsMatcher).toBe(argsMatcher);
  });

  it.each([
    'git status; Remove-Item x',
    'git log | Select-Object -First 5',
    'git status && git push',
    'git status & git push',
    'git status > out.txt',
    'git show $env:SECRET',
    'git show $(Get-Content x)',
    'git add @(Get-Content x)',
    'git add @files',
    'git status `\n--short',
    'git status\nRemove-Item x',
    '& { Remove-Item x }',
    '& "C:/tools/run.exe"',
    '. ./profile.ps1',
    'iex "git status"',
    'Invoke-Expression "git status"',
    'Start-Process notepad',
    'START-PROCESS notepad',
    'Invoke-Command -ScriptBlock x',
    'pwsh -c ls',
    'powershell -EncodedCommand aGVsbG8=',
    'acme-shell -EncodedCommand aGVsbG8=',
    'acme-shell -enc aGVsbG8=',
  ])('never always allows %j', (command) => {
    expect(powerShell({ command }).isSavable).toBe(false);
  });

  it('allows once the shown command and never through a rule that reads aliases', () => {
    const ask = { toolName: 'PowerShell', input: { command: 'ls' } };
    const grant = oncePatternText(ask);
    expect(exactGrantOf({ grant: grant ?? '' })).toEqual({
      tool: 'PowerShell',
      field: 'command',
      value: 'ls',
    });
    expect(onceReachOf({ ...ask, limits: NO_ONCE_LIMITS })).toBe('call');
    expect(oncePatternText({ toolName: 'PowerShell', input: {} })).toBeNull();
  });

  it('matches its command in any case, and never the command of the other tool', () => {
    const input = { command: 'Git Push origin' };
    const own = parseToolPattern({ pattern: 'PowerShell(git push *)' });
    expect(own.matches({ toolName: 'PowerShell', input })).toBe(true);
    expect(own.matches({ toolName: 'Bash', input: { command: 'git push origin' } })).toBe(false);
    const bash = parseToolPattern({ pattern: 'Bash(git push *)' });
    expect(bash.matches({ toolName: 'PowerShell', input: { command: 'git push x' } })).toBe(false);
    expect(bash.matches({ toolName: 'Bash', input })).toBe(false);
  });
});

describe('a command whose words can not be read', () => {
  it.each([
    '$RUNNER --all',
    '`which acme` --all',
    'git $VERB',
    'git\nrm -rf dist',
    'pnpm&rm -rf dist',
    'git >out',
  ])('%j never becomes a rule with those words in it', (command) => {
    const { pattern, isSavable } = prefixRuleFor({ toolName: 'Bash', input: { command } });
    const hasHiddenWord = /[$`<>&\n]|rm/.test(pattern.argsMatcher ?? '');
    expect(isSavable && hasHiddenWord).toBe(false);
  });

  it('still allows the verbs of the app its own tool', () => {
    const command = '"$GOODBOY_BIN" query github pr-comments --number 7';
    expect(prefixRuleFor({ toolName: 'Bash', input: { command } }).isSavable).toBe(true);
  });

  it.each(['Bash', 'PowerShell'])(
    'allows one verb of the call an agent types on Windows, never all of them, in %s',
    (toolName) => {
      const command = 'goodboy query linear issue ENG-7';
      const rule = prefixRuleFor({ toolName, input: { command } });

      expect(rule.pattern).toEqual({ tool: toolName, argsMatcher: 'goodboy query linear issue *' });
      expect(rule.isSavable).toBe(true);
      expect(rule.isDeniable).toBe(false);
    },
  );
});

describe('a program that can run anything', () => {
  it.each(['powershell', 'pwsh', 'cmd', 'wscript', 'cscript', 'mshta', 'rundll32'])(
    '%s is refused with and without .exe, in any case, in both tools',
    (program) => {
      for (const word of [program, `${program}.exe`, `${program.toUpperCase()}.EXE`]) {
        for (const tool of ['Bash', 'PowerShell']) {
          const pattern = { tool, argsMatcher: `${word} *` };
          expect(ruleRefusalOf({ pattern, decision: 'allow' }), word).toContain(
            `"${program}" can run any command`,
          );
          expect(ruleRefusalOf({ pattern, decision: 'deny' })).toBeNull();
        }
      }
    },
  );
});

describe('one place on the disk, in every spelling', () => {
  const SPELLINGS = [
    'C:\\work\\a\\x.ts',
    'c:/work/a/x.ts',
    'C:/WORK/A/x.ts',
    '\\\\?\\C:\\work\\a\\x.ts',
    'C:\\work\\b\\..\\a\\x.ts',
    'C:\\work\\.\\a\\\\x.ts',
    '/c/work/a/x.ts',
    '/c/Work/b/../a/x.ts',
  ];
  const OUTSIDE = [
    'C:\\work-secret\\x.ts',
    'C:\\work\\a-secret\\x.ts',
    'C:\\work\\a\\..\\..\\secret\\x.ts',
    '/c/work/a/../../secret/x.ts',
    '/c/work/a\\..\\..\\secret\\x.ts',
    'D:\\work\\a\\x.ts',
    '\\\\harborline\\c\\work\\a\\x.ts',
  ];

  it.each([
    ['Read', 'Read(//c/work/a/**)'],
    ['Read', 'Read(C:\\work\\a\\**)'],
    ['Read', 'Read(\\\\?\\C:\\work\\a\\**)'],
    ['Edit', 'Edit(//c/work/a/**)'],
    ['Edit', 'Edit(C:/Work/A/**)'],
    ['Write', 'Write(C:\\work\\b\\..\\a\\**)'],
  ])('%s: %s', (toolName, pattern) => {
    const { matches } = parseToolPattern({ pattern });
    for (const file_path of SPELLINGS) {
      const ask = { toolName, input: { file_path }, isWindows: true };
      expect(matches(ask), file_path).toBe(true);
    }
    for (const file_path of OUTSIDE) {
      const ask = { toolName, input: { file_path }, isWindows: true };
      expect(matches(ask), file_path).toBe(false);
    }
  });

  it('reads the path of a notebook', () => {
    const { matches } = parseToolPattern({ pattern: 'NotebookEdit(C:\\work\\**)' });
    const ask = { toolName: 'NotebookEdit' };
    expect(matches({ ...ask, input: { notebook_path: 'c:/work/a.ipynb' } })).toBe(true);
    expect(matches({ ...ask, input: { notebook_path: 'c:/other/a.ipynb' } })).toBe(false);
  });

  it('leaves a step up out of a folder before the rule is read, on every system', () => {
    const { matches } = parseToolPattern({ pattern: 'Read(//work/ledger-core/**)' });
    const out = { file_path: '/work/ledger-core/../notify-relay/a.ts' };
    const back = { file_path: '/work/notify-relay/../ledger-core/a.ts' };
    expect(matches({ toolName: 'Read', input: out })).toBe(false);
    expect(matches({ toolName: 'Read', input: back })).toBe(true);
    expect(prefixRuleFor({ toolName: 'Read', input: out }).pattern).toEqual({
      tool: 'Read',
      argsMatcher: '//work/notify-relay/**',
    });
  });
});
