import { describe, expect, it } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type PermissionRequestId,
  type PermissionRule,
  type PermissionRuleId,
  type PermissionRulePattern,
  type ProviderRunId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { PermissionEngine } from './engine';
import { prefixRuleFor } from './permissionActionPatterns';

const AT = brandId<IsoDateTime>({ value: '2024-01-01T00:00:00.000Z' });
const context = {
  sessionId: brandId<SessionId>({ value: 'session-1' }),
  workspaceId: brandId<WorkspaceId>({ value: 'ws-1' }),
};

type RuleParams = {
  readonly decision: 'allow' | 'deny';
  readonly pattern: PermissionRulePattern;
  readonly priority: number;
};

const ruleOf = ({ decision, pattern, priority }: RuleParams): PermissionRule => ({
  id: brandId<PermissionRuleId>({ value: `${decision}-rule` }),
  scope: 'global',
  decision,
  pattern,
  priority,
  createdAt: AT,
  updatedAt: AT,
});

type HeldParams = {
  readonly pattern: PermissionRulePattern;
  readonly command: string;
  readonly toolName?: string;
};

const isHeld = ({ pattern, command, toolName = 'Bash' }: HeldParams): boolean =>
  new PermissionEngine({ isWindows: true }).decide({
    request: {
      id: brandId<PermissionRequestId>({ value: 'req-1' }),
      runId: brandId<ProviderRunId>({ value: 'run-1' }),
      toolUseId: 'tool-use-1',
      toolName,
      input: { command },
      at: AT,
    },
    rules: [
      ruleOf({ decision: 'allow', pattern: { tool: toolName }, priority: 0 }),
      ruleOf({ decision: 'deny', pattern, priority: 5 }),
    ],
    context,
  }).decision === 'deny';

type CommandParams = {
  readonly command: string;
};

const bash = ({ command }: CommandParams) =>
  prefixRuleFor({ toolName: 'Bash', input: { command }, isWindows: true });

describe('never allow on Windows', () => {
  it.each([
    ['make 2>&1', 'make *', 'make'],
    ['make 2>&1 | tail -20', 'make *', 'make'],
    ['make 2>&1 test', 'make *', 'make test'],
    ['make >out', 'make *', 'make'],
    ['make > out', 'make *', 'make'],
    ['make>out', 'make *', 'make'],
    ['make >>logs/out.txt 2>&1', 'make *', 'make'],
    ['make 2>nul', 'make *', 'make'],
    ['make <input.txt', 'make *', 'make'],
    ['make &>out test', 'make *', 'make test'],
    ['>out make', 'make *', 'make'],
    ['2>&1 >out make test', 'make test *', 'make test'],
    ['pnpm 2>&1', 'pnpm *', 'pnpm'],
    ['pnpm 2>&1 | tail -5', 'pnpm *', 'pnpm'],
    ['pnpm --dir apps/desktop test 2>&1', 'pnpm *', 'pnpm'],
    ['pnpm test 2>&1 | tail -5', 'pnpm test *', 'pnpm test'],
    ['cargo 2>&1 | tail', 'cargo *', 'cargo'],
    ['cargo &>out', 'cargo *', 'cargo'],
    ['cargo &>>out', 'cargo *', 'cargo'],
    ['ls -la >out && rm out', 'ls *', 'ls'],
    ['git push origin main', 'git push *', 'git push'],
    ['make "a;b" 2>&1', 'make "a;b" *', 'make "a;b"'],
  ])('given on %j saves %s, which catches it and %s', (command, argsMatcher, bare) => {
    const { pattern, isDeniable } = bash({ command });
    expect(isDeniable).toBe(true);
    expect(pattern).toEqual({ tool: 'Bash', argsMatcher });
    expect(isHeld({ pattern, command })).toBe(true);
    expect(isHeld({ pattern, command: bare })).toBe(true);
    expect(isHeld({ pattern, command: `cd apps && ${command}` })).toBe(true);
  });

  it.each(['cat <<<x\nmake', 'cd apps\nmake -C src/billing', 'true || make', 'sleep 1 & make'])(
    'for "make" catches it inside %j',
    (command) => {
      expect(isHeld({ pattern: bash({ command: 'make 2>&1' }).pattern, command })).toBe(true);
    },
  );

  it.each([
    'git.exe push origin',
    'GIT.EXE push',
    '"git" push origin',
    '/mingw64/bin/git push',
    '"C:/Program Files/Git/cmd/git.exe" push 2>&1',
    'cd apps && git.exe push',
  ])('for "git push" catches it as %j', (command) => {
    const { pattern } = bash({ command: 'git push origin' });
    expect(isHeld({ pattern, command })).toBe(true);
  });

  it.each(['git.exe pull', 'mygit push', 'git.exe-old push', 'echo git.exe push'])(
    'for "git push" leaves %j alone',
    (command) => {
      const { pattern } = bash({ command: 'git push origin' });
      expect(isHeld({ pattern, command })).toBe(false);
    },
  );

  it.each([
    'cmake .',
    'maker 2>&1',
    'echo make',
    'echo "x; make y"',
    'cat >run.sh <<EOF\nmake test\nEOF',
    'tail -20 make',
  ])('for "make" leaves %j alone', (command) => {
    const { pattern } = bash({ command: 'make 2>&1' });
    expect(pattern.argsMatcher).toBe('make *');
    expect(isHeld({ pattern, command })).toBe(false);
  });

  it.each(['git status >out', 'git status 2>&1 | Select-Object x', 'git status *>out'])(
    'holds for the PowerShell command %j in both shells',
    (command) => {
      const { pattern } = prefixRuleFor({
        toolName: 'PowerShell',
        input: { command },
        isWindows: true,
      });
      expect(pattern).toEqual({ tool: 'PowerShell', argsMatcher: 'git status *' });
      for (const toolName of ['PowerShell', 'Bash']) {
        expect(isHeld({ pattern, command, toolName }), toolName).toBe(true);
        expect(isHeld({ pattern, command: 'git status', toolName }), toolName).toBe(true);
      }
    },
  );

  it('is never offered for the app its own tool behind a redirect', () => {
    const command = '>out "$GOODBOY_BIN" query mount fork';
    expect(bash({ command }).isDeniable).toBe(false);
  });
});

describe('always allow on Windows, on a command with a redirect', () => {
  it.each([
    'make 2>&1',
    'make 2>&1 | tail -20',
    'make 2>&1 test',
    'make >out',
    'make>out',
    '>out make',
    'pnpm 2>&1',
    'cargo 2>&1 | tail',
    'cargo &>out',
    'make 2>nul',
    'ls>out',
    'make test>out',
  ])('is not offered for %j, whose words the redirect cuts', (command) => {
    expect(bash({ command }).isSavable).toBe(false);
  });

  it.each([
    ['pnpm test 2>&1 | tail -5', 'pnpm test *'],
    ['make test >out', 'make test *'],
    ['ls 2>&1', 'ls *'],
    ['make -j4 >out', 'make *'],
  ])('for %j saves the words before it', (command, argsMatcher) => {
    const { pattern, isSavable } = bash({ command });
    expect(isSavable).toBe(true);
    expect(pattern).toEqual({ tool: 'Bash', argsMatcher });
  });
});
