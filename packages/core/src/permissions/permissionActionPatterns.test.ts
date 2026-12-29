import { describe, expect, it } from 'vitest';
import { exactGrantOf } from './exactGrantOf';
import { ruleRefusalOf } from './ruleRefusalOf';
import {
  actionNounOf,
  commandPrefix,
  isFilePathTool,
  oncePatternText,
  prefixRuleFor,
  toolClassOf,
} from './permissionActionPatterns';

describe('commandPrefix', () => {
  it('keeps the runner and its subcommand', () => {
    expect(commandPrefix({ command: 'pnpm test --filter ledger-core' })).toBe('pnpm test');
    expect(commandPrefix({ command: 'git push origin main' })).toBe('git push');
  });

  it('falls back to the first token for a bare command', () => {
    expect(commandPrefix({ command: 'ls -la' })).toBe('ls');
  });

  it('cuts at the first chain operator', () => {
    expect(commandPrefix({ command: 'pnpm test && rm -rf dist' })).toBe('pnpm test');
    expect(commandPrefix({ command: 'git status; git push' })).toBe('git status');
  });

  it("keeps the provider and the verb of the app's own query tool, so one verb is allowed at a time", () => {
    expect(
      commandPrefix({ command: '"$GOODBOY_BIN" query github pr-comments --number 7 --json' }),
    ).toBe('"$GOODBOY_BIN" query github pr-comments');
    expect(commandPrefix({ command: '$GOODBOY_BIN query github pr-thread-reply --body x' })).toBe(
      '$GOODBOY_BIN query github pr-thread-reply',
    );
    expect(commandPrefix({ command: '"$GOODBOY_BIN" query --help' })).toBe('"$GOODBOY_BIN"');
  });

  it('does not treat a flag as the subcommand', () => {
    expect(commandPrefix({ command: 'git -C repo status' })).toBe('git');
  });
});

describe('oncePatternText', () => {
  it('scopes a Read to its file, in the rule form of an absolute path', () => {
    expect(
      oncePatternText({ toolName: 'Read', input: { file_path: '/notify-relay/README.md' } }),
    ).toBe('Read(//notify-relay/README.md)');
    expect(oncePatternText({ toolName: 'Read', input: { file_path: 'docs/notes.md' } })).toBe(
      'Read(docs/notes.md)',
    );
  });

  it('renders the exact bash command', () => {
    expect(
      oncePatternText({ toolName: 'Bash', input: { command: 'pnpm test --filter ledger-core' } }),
    ).toBe('Bash(pnpm test --filter ledger-core)');
  });

  it('names an edit by its whole input, never by a rule the CLI reads its own way', () => {
    const cases = [
      { toolName: 'Edit', field: 'file_path', path: '/repo/src/refund.ts' },
      { toolName: 'Write', field: 'file_path', path: '/repo/app/(auth)/[id]/page.tsx' },
      { toolName: 'NotebookEdit', field: 'notebook_path', path: '/repo/ledger.ipynb' },
    ];
    for (const { toolName, field, path } of cases) {
      const input = { [field]: path, content: 'x' };
      const grant = oncePatternText({ toolName, input });
      expect(exactGrantOf({ grant: grant ?? '' })).toEqual({
        tool: toolName,
        field: '*',
        value: JSON.stringify(input),
      });
      expect(oncePatternText({ toolName, input: { content: 'x' } })).toBeNull();
    }
  });

  it('never writes a command with rule syntax in it as a rule', () => {
    const commands = [
      'rm -rf build/*',
      'echo a),Bash(*',
      'grep "a(b" src',
      'git commit -m "fix(ledger-core): round, then pay"',
      'ls src/[id]',
      'ls a?.ts',
      'echo a\\ b',
      'cat <<EOF\nhello\nEOF',
    ];
    for (const command of commands) {
      const grant = oncePatternText({ toolName: 'Bash', input: { command } });
      expect(grant).not.toMatch(/^Bash/);
      expect(exactGrantOf({ grant: grant ?? '' })).toEqual({
        tool: 'Bash',
        field: 'command',
        value: command,
      });
    }
  });

  it('never writes a read path with rule syntax in it as a rule', () => {
    const page = '/work/ledger-core/app/[id]/page.tsx';
    const read = oncePatternText({ toolName: 'Read', input: { file_path: page } });
    expect(exactGrantOf({ grant: read ?? '' })).toEqual({
      tool: 'Read',
      field: 'file_path',
      value: page,
    });
    const folder = '/work/ledger-core/app/(auth)';
    const grep = oncePatternText({ toolName: 'Grep', input: { pattern: 'x', path: folder } });
    expect(exactGrantOf({ grant: grep ?? '' })).toEqual({
      tool: 'Grep',
      field: 'path',
      value: folder,
    });
  });

  it('turns a Grep or Glob into a scoped read of the directory it searches', () => {
    expect(
      oncePatternText({
        toolName: 'Grep',
        input: { pattern: 'refund', path: '/ledger-core/apps/billing' },
      }),
    ).toBe('Read(//ledger-core/apps/billing/**)');
    expect(
      oncePatternText({
        toolName: 'Glob',
        input: { pattern: '*.ts', path: '/ledger-core/apps/billing/' },
      }),
    ).toBe('Read(//ledger-core/apps/billing/**)');
  });

  it('scopes a Grep aimed at one file to its folder', () => {
    expect(
      oncePatternText({
        toolName: 'Grep',
        input: { pattern: 'x', path: '/ledger-core/.env.local' },
      }),
    ).toBe('Read(//ledger-core/.env.local)');
  });

  it('keeps a Glob of a dotted folder inside that folder', () => {
    expect(
      oncePatternText({
        toolName: 'Glob',
        input: { pattern: '*', path: '/work/ledger-core/release.v2/' },
      }),
    ).toBe('Read(//work/ledger-core/release.v2/**)');
    expect(
      oncePatternText({
        toolName: 'Glob',
        input: { pattern: '*', path: '/work/ledger-core/release.v2' },
      }),
    ).toBe('Read(//work/ledger-core/release.v2/**)');
  });

  it('scopes a saved Read of an extensionless file to its parent folder', () => {
    expect(
      prefixRuleFor({ toolName: 'Read', input: { file_path: '/work/ledger-core/LICENSE' } })
        .pattern,
    ).toEqual({ tool: 'Read', argsMatcher: '//work/ledger-core/**' });
  });

  it.each([
    ['Grep', { pattern: 'x' }],
    ['Grep', { pattern: 'x', path: 'src' }],
    ['Glob', { pattern: 'x', path: '/' }],
    ['Grep', { pattern: 'x', path: '\\\\harborline\\share' }],
    ['Read', {}],
  ])('allows that %s alone when no folder can be read from %j', (toolName, input) => {
    const grant = oncePatternText({ toolName, input });
    expect(exactGrantOf({ grant: grant ?? '' })).toEqual({
      tool: toolName,
      field: '*',
      value: JSON.stringify(input),
    });
  });

  it.each([
    ['Read', { file_path: 'C:\\work\\ledger-core\\README.md' }, '//c/work/ledger-core/README.md'],
    ['Read', { file_path: 'c:/work/ledger-core/README.md' }, '//c/work/ledger-core/README.md'],
    ['Grep', { pattern: 'x', path: 'C:\\work\\ledger-core\\src' }, '//c/work/ledger-core/src/**'],
    ['Glob', { pattern: 'x', path: 'C:\\work\\ledger-core\\' }, '//c/work/ledger-core/**'],
  ])('scopes a %s of %j to its place on the disk', (toolName, input, scope) => {
    expect(oncePatternText({ toolName, input })).toBe(`Read(${scope})`);
  });

  it('never writes a Windows path with rule syntax in it as a rule', () => {
    const page = 'C:\\work\\ledger-core\\app\\[id]\\page.tsx';
    const read = oncePatternText({ toolName: 'Read', input: { file_path: page } });
    expect(exactGrantOf({ grant: read ?? '' })).toEqual({
      tool: 'Read',
      field: 'file_path',
      value: page,
    });
  });

  it('grants nothing when a command or an edit names no target', () => {
    expect(oncePatternText({ toolName: 'Bash', input: {} })).toBeNull();
    expect(oncePatternText({ toolName: 'Bash', input: { command: ' ' } })).toBeNull();
    expect(oncePatternText({ toolName: 'Edit', input: {} })).toBeNull();
    expect(oncePatternText({ toolName: 'NotebookEdit', input: {} })).toBeNull();
  });
});

describe('prefixRuleFor', () => {
  it('builds a command-prefix pattern for Bash, not a blanket allow', () => {
    const rule = prefixRuleFor({
      toolName: 'Bash',
      input: { command: 'pnpm test --filter ledger-core' },
    });
    expect(rule.pattern).toEqual({ tool: 'Bash', argsMatcher: 'pnpm test *' });
    expect(rule.label).toBe('Always allow "pnpm test"');
    expect(rule.subject).toBe('"pnpm test"');
  });

  it('never doubles the quotes of a quoted command in the label', () => {
    const rule = prefixRuleFor({
      toolName: 'Bash',
      input: { command: '"$GOODBOY_BIN" query github pr-comments --number 7' },
    });
    expect(rule.pattern).toEqual({
      tool: 'Bash',
      argsMatcher: '"$GOODBOY_BIN" query github pr-comments *',
    });
    expect(rule.label).toBe('Always allow "$GOODBOY_BIN query github pr-comments"');
    expect(rule.label).not.toContain('""');
  });

  it('builds a bare-tool pattern for a file edit', () => {
    const rule = prefixRuleFor({ toolName: 'Edit', input: { file_path: '/repo/src/refund.ts' } });
    expect(rule.pattern).toEqual({ tool: 'Edit' });
    expect(rule.label).toBe('Always allow edits');
    expect(rule.subject).toBe('edits');
  });
});

describe('what a saved rule may hold', () => {
  it('refuses a prefix that would allow any command', () => {
    const commands = [
      'bash -c "pnpm test"',
      '/bin/sh -c ls',
      'zsh run.sh',
      'env A=1 ls',
      'sudo ls',
      'xargs rm',
      'eval ls',
      'exec ls',
      'nohup pnpm dev',
      'time pnpm test',
      'CI=1 bash x.sh',
      '"bash" -c ls',
    ];
    for (const command of commands) {
      const rule = prefixRuleFor({ toolName: 'Bash', input: { command } });
      expect(rule.isSavable, command).toBe(false);
      expect(rule.isDeniable, command).toBe(true);
    }
    expect(prefixRuleFor({ toolName: 'Bash', input: { command: 'pnpm test' } }).isSavable).toBe(
      true,
    );
  });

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
    '"/Applications/Acme Tools/run" --all',
  ])('never always allows %s', (command) => {
    const { isSavable } = prefixRuleFor({ toolName: 'Bash', input: { command } });
    expect(isSavable).toBe(false);
  });

  it.each(['powershell *', 'cmd.exe:*', 'C:/Windows/System32/cmd.exe *', '"C:\\bin\\pwsh.exe" *'])(
    'refuses the typed rule %s',
    (argsMatcher) => {
      const pattern = { tool: 'Bash', argsMatcher };
      expect(ruleRefusalOf({ pattern, decision: 'allow' })).toContain('can run any command');
      expect(ruleRefusalOf({ pattern, decision: 'deny' })).toBeNull();
    },
  );

  it('never offers to forbid the app its own tool', () => {
    for (const bin of ['"$GOODBOY_BIN"', '$GOODBOY_BIN']) {
      const command = `${bin} query mount fork --mount m-1`;
      expect(prefixRuleFor({ toolName: 'Bash', input: { command } }).isDeniable).toBe(false);
    }
  });

  it('refuses a prefix or a folder that the rule list would read as something else', () => {
    for (const command of ['x),Bash( y', 'r* y', '']) {
      const rule = prefixRuleFor({ toolName: 'Bash', input: { command } });
      expect(rule.isSavable, command).toBe(false);
      expect(rule.isDeniable, command).toBe(false);
    }
    const read = prefixRuleFor({
      toolName: 'Read',
      input: { file_path: '/work/ledger-core/app/[id]/page.tsx' },
    });
    expect(read.isSavable).toBe(false);
  });

  it('says why a typed rule is refused and lets a plain one through', () => {
    const refusal = (argsMatcher: string) =>
      ruleRefusalOf({ pattern: { tool: 'Bash', argsMatcher }, decision: 'allow' });
    expect(refusal('sudo *')).toContain('"sudo" can run any command');
    expect(refusal('bash:*')).toContain('"bash" can run any command');
    expect(refusal('echo a, b *')).toContain('a comma');
    expect(refusal('git push *')).toBeNull();
    expect(ruleRefusalOf({ pattern: { tool: 'Bash' }, decision: 'allow' })).toBeNull();
    expect(
      ruleRefusalOf({ pattern: { tool: 'Bash', argsMatcher: 'sudo *' }, decision: 'deny' }),
    ).toBeNull();
  });
});

describe('prefixRuleFor read tools', () => {
  it('stores a Grep rule as a read of its folder, in words that say reads', () => {
    const rule = prefixRuleFor({
      toolName: 'Grep',
      input: { pattern: 'refund', path: '/work/ledger-core/apps/billing' },
    });
    expect(rule.pattern).toEqual({
      tool: 'Read',
      argsMatcher: '//work/ledger-core/apps/billing/**',
    });
    expect(rule.sessionPattern).toEqual(rule.pattern);
    expect(rule.subject).toBe('reads in apps/billing');
    expect(rule.label).toBe('Always allow reads in apps/billing');
    expect(rule.sessionLabel).toBe('Allow reads in apps/billing in this session');
  });

  it('reads the folder of a Read file path', () => {
    const rule = prefixRuleFor({
      toolName: 'Read',
      input: { file_path: '/work/notify-relay/docs/README.md' },
    });
    expect(rule.pattern).toEqual({ tool: 'Read', argsMatcher: '//work/notify-relay/docs/**' });
    expect(rule.label).toBe('Always allow reads in notify-relay/docs');
  });

  it('names the folder of a Windows path and never all reads', () => {
    const rule = prefixRuleFor({
      toolName: 'Read',
      input: { file_path: 'C:\\work\\notify-relay\\docs\\README.md' },
    });
    expect(rule.pattern).toEqual({ tool: 'Read', argsMatcher: '//c/work/notify-relay/docs/**' });
    expect(rule.label).toBe('Always allow reads in notify-relay/docs');
    expect(rule.isSavable).toBe(true);
  });

  it('keeps a bare read rule when no absolute path is asked', () => {
    const rule = prefixRuleFor({ toolName: 'Glob', input: { pattern: '*.ts' } });
    expect(rule.pattern).toEqual({ tool: 'Glob' });
    expect(rule.label).toBe('Always allow reads');
    expect(rule.sessionLabel).toBe('Allow reads in this session');
  });
});

describe('copy per tool class', () => {
  it('says commands only for a shell command and edits only for an edit tool', () => {
    const shell = prefixRuleFor({ toolName: 'Bash', input: { command: 'ls -la' } });
    expect(shell.sessionLabel).toBe('Allow all commands in this session');
    const edit = prefixRuleFor({ toolName: 'Write', input: { file_path: '/repo/a.ts' } });
    expect(edit.label).toBe('Always allow edits');
    expect(edit.sessionLabel).toBe('Allow all edits in this session');
    const fetch = prefixRuleFor({ toolName: 'WebFetch', input: { url: 'https://acme.test' } });
    expect(fetch.label).toBe('Always allow WebFetch');
    expect(fetch.subject).toBe('WebFetch');
    expect(fetch.sessionLabel).toBe('Allow WebFetch in this session');
    for (const rule of [fetch, prefixRuleFor({ toolName: 'Grep', input: {} })]) {
      expect(rule.label).not.toMatch(/edits|commands/);
      expect(rule.sessionLabel).not.toMatch(/edits|commands/);
    }
  });

  it('names the class of each tool and the noun of its once grant', () => {
    expect(toolClassOf({ toolName: 'Bash' })).toBe('shell');
    expect(toolClassOf({ toolName: 'MultiEdit' })).toBe('edit');
    expect(toolClassOf({ toolName: 'Grep' })).toBe('read');
    expect(toolClassOf({ toolName: 'WebSearch' })).toBe('other');
    expect(actionNounOf({ toolName: 'Bash' })).toBe('command');
    expect(actionNounOf({ toolName: 'Edit' })).toBe('edit');
    expect(actionNounOf({ toolName: 'Glob' })).toBe('read');
    expect(actionNounOf({ toolName: 'WebFetch' })).toBe('call');
  });
});

describe('isFilePathTool', () => {
  it('recognizes the file-editing tools', () => {
    expect(isFilePathTool({ toolName: 'Edit' })).toBe(true);
    expect(isFilePathTool({ toolName: 'Write' })).toBe(true);
    expect(isFilePathTool({ toolName: 'Bash' })).toBe(false);
  });
});
