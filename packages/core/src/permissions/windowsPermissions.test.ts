import { describe, expect, it } from 'vitest';
import { exactGrantOf } from './exactGrantOf';
import { parseToolPattern } from './matcher';
import { NO_ONCE_LIMITS, onceReachOf } from './onceReachOf';
import { oncePatternText, prefixRuleFor, toolClassOf } from './permissionActionPatterns';
import { ruleRefusalOf } from './ruleRefusalOf';

const isWindows = true;

type CommandParams = {
  readonly command: string;
};

const powerShell = ({ command }: CommandParams) =>
  prefixRuleFor({ toolName: 'PowerShell', input: { command }, isWindows });

describe('an ask whose target can not be read', () => {
  it.each([
    ['Read', {}],
    ['Read', { file_path: 'README.md' }],
    ['Read', { file_path: 'docs/notes.md' }],
    ['Read', { file_path: '\\\\harborline\\share\\a.md' }],
    ['Read', { file_path: '//harborline/share/a.md' }],
    ['Read', { file_path: 'C:\\notes.md' }],
    ['Read', { file_path: '/work/ledger-core/a.md' }],
    ['Read', { file_path: 'C:\\work\\LEDGER~1\\a.md' }],
    ['Grep', { pattern: 'x' }],
    ['Grep', { pattern: 'x', path: 'src' }],
    ['Glob', { pattern: '*', path: '/' }],
    ['Glob', { pattern: '*', path: 'C:\\' }],
    ['Edit', {}],
    ['NotebookEdit', { file_path: 7 }],
    ['Bash', {}],
    ['PowerShell', { command: 7 }],
  ])('%s of %j never gets a saved rule', (toolName, input) => {
    const rule = prefixRuleFor({ toolName, input, isWindows });
    expect(rule.isSavable).toBe(false);
    expect(rule.sessionPattern).toBe(rule.pattern);
  });

  it.each(['README.md', 'docs/notes.md', '.env', '~/notes.md', '..\\notes.md'])(
    'Read of the relative path %s is allowed as that file, not as a pattern',
    (path) => {
      const grant = oncePatternText({ toolName: 'Read', input: { file_path: path }, isWindows });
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
    const grant = oncePatternText({ toolName, input, isWindows });
    expect(exactGrantOf({ grant: grant ?? '' })?.field).toBe('*');
  });
});

describe('PowerShell as a command tool', () => {
  it('is a shell, and saves a rule for the asked command only', () => {
    expect(toolClassOf({ toolName: 'PowerShell', isWindows })).toBe('shell');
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
    const ask = { toolName: 'PowerShell', input: { command: 'ls' }, isWindows };
    const grant = oncePatternText(ask);
    expect(exactGrantOf({ grant: grant ?? '' })).toEqual({
      tool: 'PowerShell',
      field: 'command',
      value: 'ls',
    });
    expect(onceReachOf({ ...ask, limits: NO_ONCE_LIMITS })).toBe('call');
    expect(oncePatternText({ toolName: 'PowerShell', input: {}, isWindows })).toBeNull();
  });

  it('matches its command in any case, and never the command of the other tool', () => {
    const input = { command: 'Git Push origin' };
    const own = parseToolPattern({ pattern: 'PowerShell(git push *)', isWindows });
    expect(own.matches({ toolName: 'PowerShell', input })).toBe(true);
    expect(own.matches({ toolName: 'Bash', input: { command: 'git push origin' } })).toBe(false);
    const bash = parseToolPattern({ pattern: 'Bash(git push *)', isWindows });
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
    const { pattern, isSavable } = prefixRuleFor({
      toolName: 'Bash',
      input: { command },
      isWindows,
    });
    const hasHiddenWord = /[$`<>&\n]|rm/.test(pattern.argsMatcher ?? '');
    expect(isSavable && hasHiddenWord).toBe(false);
  });

  it('still allows the verbs of the app its own tool', () => {
    const command = '"$GOODBOY_BIN" query github pr-comments --number 7';
    const { isSavable } = prefixRuleFor({ toolName: 'Bash', input: { command }, isWindows });
    expect(isSavable).toBe(true);
  });

  it.each([
    'goodboy.exe query linear issue ENG-7',
    'Goodboy query linear issue ENG-7',
    '"goodboy" query linear issue ENG-7',
    '/c/Users/rowan/AppData/Local/Goodboy/bin/goodboy.exe query linear issue ENG-7',
    'C:\\Goodboy\\bin\\goodboy.exe query linear issue ENG-7',
    './goodboy query linear issue ENG-7',
  ])('allows one verb of its own tool when it is written %j', (command) => {
    for (const toolName of ['Bash', 'PowerShell']) {
      const rule = prefixRuleFor({ toolName, input: { command }, isWindows });
      expect(rule.pattern.argsMatcher).toBe(command.replace('ENG-7', '*'));
      expect(rule.isDeniable).toBe(false);
    }
  });

  it.each([
    'goodboy.exe',
    'goodboy --help',
    'Goodboy --json query linear issue ENG-7',
    '"goodboy" --help',
    'goodboy query --json linear issue ENG-7',
    'goodboy query linear',
    'goodboy query linear --help',
    '/c/Goodboy/goodboy.exe --json query mount fork',
  ])('never saves every verb of its own tool from %j', (command) => {
    for (const toolName of ['Bash', 'PowerShell']) {
      const rule = prefixRuleFor({ toolName, input: { command }, isWindows });
      expect(rule.isSavable).toBe(false);
      expect(rule.isDeniable).toBe(false);
    }
  });

  it('reads a program of that name on a Mac as any other program, as before', () => {
    const command = 'goodboy query linear issue ENG-7';
    const rule = prefixRuleFor({ toolName: 'Bash', input: { command } });
    expect(rule.pattern).toEqual({ tool: 'Bash', argsMatcher: 'goodboy *' });
    expect(rule.isSavable).toBe(true);
    expect(rule.isDeniable).toBe(true);
  });

  it.each(['Bash', 'PowerShell'])(
    'allows one verb of the call an agent types on Windows, never all of them, in %s',
    (toolName) => {
      const command = 'goodboy query linear issue ENG-7';
      const rule = prefixRuleFor({ toolName, input: { command }, isWindows });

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
          expect(ruleRefusalOf({ pattern, decision: 'allow', isWindows }), word).toContain(
            `"${program}" can run any command`,
          );
          expect(ruleRefusalOf({ pattern, decision: 'deny', isWindows })).toBeNull();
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
    const { matches } = parseToolPattern({ pattern, isWindows });
    for (const file_path of SPELLINGS) {
      const ask = { toolName, input: { file_path } };
      expect(matches(ask), file_path).toBe(true);
    }
    for (const file_path of OUTSIDE) {
      const ask = { toolName, input: { file_path } };
      expect(matches(ask), file_path).toBe(false);
    }
  });

  it('reads the path of a notebook', () => {
    const { matches } = parseToolPattern({ pattern: 'NotebookEdit(C:\\work\\**)', isWindows });
    const ask = { toolName: 'NotebookEdit' };
    expect(matches({ ...ask, input: { notebook_path: 'c:/work/a.ipynb' } })).toBe(true);
    expect(matches({ ...ask, input: { notebook_path: 'c:/other/a.ipynb' } })).toBe(false);
  });

  it('leaves a step up out of a folder before the rule is read', () => {
    const { matches } = parseToolPattern({ pattern: 'Read(//c/work/ledger-core/**)', isWindows });
    const out = { file_path: '/c/work/ledger-core/../notify-relay/a.ts' };
    const back = { file_path: '/c/work/notify-relay/../ledger-core/a.ts' };
    expect(matches({ toolName: 'Read', input: out })).toBe(false);
    expect(matches({ toolName: 'Read', input: back })).toBe(true);
    expect(prefixRuleFor({ toolName: 'Read', input: out, isWindows }).pattern).toEqual({
      tool: 'Read',
      argsMatcher: '//c/work/notify-relay/**',
    });
  });
});

describe('a Windows path', () => {
  it.each([
    'Read(//c/work/ledger-core/**)',
    'Read(//C/Work/Ledger-Core/**)',
    'Read(C:\\work\\ledger-core\\**)',
    'Read(c:/work/ledger-core/**)',
  ])('is held by %s in every spelling of the same folder', (pattern) => {
    const { matches } = parseToolPattern({ pattern, isWindows });
    for (const file_path of [
      'C:\\work\\ledger-core\\src\\a.ts',
      'c:/Work/ledger-core/src/a.ts',
      '\\\\?\\C:\\work\\ledger-core\\a.ts',
    ]) {
      expect(matches({ toolName: 'Read', input: { file_path } }), file_path).toBe(true);
    }
    for (const file_path of ['C:\\work\\ledger-core-old\\a.ts', 'D:\\work\\ledger-core\\a.ts']) {
      expect(matches({ toolName: 'Read', input: { file_path } }), file_path).toBe(false);
    }
  });

  it.each(['Edit(/c/work/**)', 'Edit(C:\\work\\**)', 'Edit(C:/work/**)'])(
    'is held by %s when it is edited in that folder',
    (pattern) => {
      const { matches } = parseToolPattern({ pattern, isWindows });
      expect(matches({ toolName: 'Edit', input: { file_path: 'c:\\Work\\a\\b.ts' } })).toBe(true);
      expect(matches({ toolName: 'Edit', input: { file_path: 'c:\\other\\b.ts' } })).toBe(false);
    },
  );

  it('keeps the case of a path that names no drive', () => {
    const { matches } = parseToolPattern({ pattern: 'Read(//work/ledger-core/**)', isWindows });
    expect(matches({ toolName: 'Read', input: { file_path: '/Work/ledger-core/a.ts' } })).toBe(
      false,
    );
  });

  it.each([
    ['Read', { file_path: 'C:\\work\\ledger-core\\README.md' }, '//c/work/ledger-core/README.md'],
    ['Read', { file_path: 'c:/work/ledger-core/README.md' }, '//c/work/ledger-core/README.md'],
    ['Grep', { pattern: 'x', path: 'C:\\work\\ledger-core\\src' }, '//c/work/ledger-core/src/**'],
    ['Glob', { pattern: 'x', path: 'C:\\work\\ledger-core\\' }, '//c/work/ledger-core/**'],
  ])('scopes a %s of %j to its place on the disk', (toolName, input, scope) => {
    expect(oncePatternText({ toolName, input, isWindows })).toBe(`Read(${scope})`);
  });

  it('is never written as a rule when it holds rule syntax', () => {
    const page = 'C:\\work\\ledger-core\\app\\[id]\\page.tsx';
    const read = oncePatternText({ toolName: 'Read', input: { file_path: page }, isWindows });
    expect(exactGrantOf({ grant: read ?? '' })).toEqual({
      tool: 'Read',
      field: 'file_path',
      value: page,
    });
  });

  it('names its folder and never all reads', () => {
    const input = { file_path: 'C:\\work\\notify-relay\\docs\\README.md' };
    const rule = prefixRuleFor({ toolName: 'Read', input, isWindows });
    expect(rule.pattern).toEqual({ tool: 'Read', argsMatcher: '//c/work/notify-relay/docs/**' });
    expect(rule.label).toBe('Always allow reads in notify-relay/docs');
    expect(rule.isSavable).toBe(true);
  });
});

describe('a yes for once on Windows', () => {
  it.each([
    ['Grep', { pattern: 'x' }],
    ['Grep', { pattern: 'x', path: 'src' }],
    ['Glob', { pattern: 'x', path: '/' }],
    ['Grep', { pattern: 'x', path: '\\\\harborline\\share' }],
    ['Read', {}],
  ])('covers that %s alone when no folder can be read from %j', (toolName, input) => {
    const grant = oncePatternText({ toolName, input, isWindows });
    expect(exactGrantOf({ grant: grant ?? '' })).toEqual({
      tool: toolName,
      field: '*',
      value: JSON.stringify(input),
    });
    expect(onceReachOf({ toolName, input, limits: NO_ONCE_LIMITS, isWindows })).toBe('call');
  });

  it('lasts until the turn ends for a search that names its folder', () => {
    const input = { pattern: '*.ts', path: 'C:\\work\\ledger-core' };
    expect(onceReachOf({ toolName: 'Glob', input, limits: NO_ONCE_LIMITS, isWindows })).toBe(
      'turn',
    );
  });
});

describe('a program that takes a program, in Bash on Windows', () => {
  it.each([
    'powershell -Command "ls"',
    'PowerShell.exe -c ls',
    'pwsh -c ls',
    'cmd /c dir',
    'CMD.EXE /c dir',
    'wsl ls',
    '/c/Windows/System32/cmd.exe /c dir',
    'C:/Windows/System32/cmd.exe /c dir',
    '"C:\\Windows\\System32\\cmd.exe" /c dir',
    '"C:/Program Files/PowerShell/7/pwsh.exe" -c ls',
    '"C:/Program Files/Acme Tools/run" --all',
  ])('is never always allowed from %s', (command) => {
    const { isSavable } = prefixRuleFor({ toolName: 'Bash', input: { command }, isWindows });
    expect(isSavable).toBe(false);
  });

  it.each(['powershell *', 'cmd.exe:*', 'C:/Windows/System32/cmd.exe *', '"C:\\bin\\pwsh.exe" *'])(
    'is refused as the typed rule %s',
    (argsMatcher) => {
      const pattern = { tool: 'Bash', argsMatcher };
      expect(ruleRefusalOf({ pattern, decision: 'allow', isWindows })).toContain(
        'can run any command',
      );
      expect(ruleRefusalOf({ pattern, decision: 'deny', isWindows })).toBeNull();
    },
  );
});
