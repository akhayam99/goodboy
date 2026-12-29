import { describe, expect, it } from 'vitest';
import { prefixRuleFor } from './permissionActionPatterns';
import { ruleRefusalOf } from './ruleRefusalOf';
import { withoutProgramEnding } from './withoutProgramEnding';

describe('withoutProgramEnding', () => {
  it.each([
    ['pwsh', 'pwsh'],
    ['pwsh.exe', 'pwsh'],
    ['Pwsh.CMD', 'Pwsh'],
    ['cmd.bat', 'cmd'],
    ['cmd.com', 'cmd'],
    ['cmd.exe.', 'cmd'],
    ['cmd...', 'cmd'],
    ['cmd.exe.cmd', 'cmd'],
    ['.', '.'],
    ['.exe', '.exe'],
    ['', ''],
    ['run.sh', 'run.sh'],
    ['executor', 'executor'],
  ])('reads %j as %j', (name, expected) => {
    expect(withoutProgramEnding({ name })).toBe(expected);
  });
});

describe('a program that runs anything on Windows, under any ending', () => {
  it.each([
    'pwsh.cmd -c x',
    'powershell.cmd -c x',
    'bash.cmd -c x',
    'cmd.bat /c x',
    'CMD.COM /c x',
    'cmd.exe. /c x',
    'C:/Windows/System32/cmd.exe. /c x',
    'winpty bash -c x',
    'winpty.exe bash -c x',
    'conhost x',
    'forfiles /c x',
    'mintty -e x',
    'msiexec /i x',
    'psexec x',
    'regsvr32 x.dll',
    'runas /user:x y',
    'schtasks /create /tr x',
    'wmic process call create x',
    'wt x',
    'dash -c x',
    'ash -c x',
    'git-bash.exe -c x',
    'git-cmd --command=x',
    'busybox sh -c x',
    'command git push',
    'builtin eval x',
    'call x',
    'explorer x.exe',
    'pcalua -a x.exe',
  ])('%s is never always allowed, and can be denied', (command) => {
    for (const toolName of ['Bash', 'PowerShell']) {
      const { pattern, isSavable, isDeniable } = prefixRuleFor({
        toolName,
        input: { command },
        isWindows: true,
      });
      expect(isSavable).toBe(false);
      expect(isDeniable).toBe(true);
      expect(ruleRefusalOf({ pattern, decision: 'allow', isWindows: true })).toContain(
        'can run any command',
      );
    }
  });

  it.each([
    ['npm.bat run build', 'npm.bat run *'],
    ['PNPM.EXE. test x', 'PNPM.EXE. test *'],
  ])('%s is read as its runner', (command, argsMatcher) => {
    const { pattern } = prefixRuleFor({ toolName: 'Bash', input: { command }, isWindows: true });
    expect(pattern.argsMatcher).toBe(argsMatcher);
  });
});
