// @vitest-environment node
import { NO_ONCE_LIMITS } from '@goodboy/core/permissions';
import { describe, expect, it } from 'vitest';
import { phoneRequestOf } from './phoneRequestOf';

const PATH = '/work/harborline/ledger-core';
const FOLDER = { path: PATH, name: 'ledger-core' };
const LINE = '\n\n[ledger-core] is the folder it runs in.';

type AskParams = {
  readonly command: string;
  readonly folder?: typeof FOLDER | null;
};

const sentOf = ({ command, folder = FOLDER }: AskParams) =>
  phoneRequestOf({ toolName: 'Bash', input: { command }, folder, limits: NO_ONCE_LIMITS });

describe('a command as the phone gets it', () => {
  it.each([
    ['a cd into its own folder', `cd ${PATH} && pnpm test`, 'cd [ledger-core] && pnpm test'],
    ['an rm of a folder inside', `rm -rf ${PATH}/dist`, 'rm -rf [ledger-core]/dist'],
    ['an rm of the folder itself', `rm -rf ${PATH}`, 'rm -rf [ledger-core]'],
    [
      'a path that is spared',
      `find . -path ${PATH}/keep -prune -o -type f -exec rm {} +`,
      'find . -path [ledger-core]/keep -prune -o -type f -exec rm {} +',
    ],
    [
      'a condition on the folder',
      `[ "$PWD" = ${PATH} ] && rm -rf keep`,
      '[ "$PWD" = [ledger-core] ] && rm -rf keep',
    ],
    [
      'a path used in each package',
      `pnpm -r exec rm -rf ${PATH}/dist`,
      'pnpm -r exec rm -rf [ledger-core]/dist',
    ],
    [
      'a path after a cd elsewhere',
      `cd apps && rm -rf ${PATH}/dist`,
      'cd apps && rm -rf [ledger-core]/dist',
    ],
    ['a path after a sign', `OUT=${PATH}/dist pnpm build`, 'OUT=[ledger-core]/dist pnpm build'],
    ['a path in quotes', `cat "${PATH}/my notes.md"`, 'cat "[ledger-core]/my notes.md"'],
  ])('names the folder with a label no shell reads: %s', (_name, command, text) => {
    expect(sentOf({ command })).toEqual({ text: `${text}${LINE}`, isWhole: true });
  });

  it('says nothing of the folder when the command does not name it', () => {
    expect(sentOf({ command: "echo 'a  b' | wc -l" })).toEqual({
      text: "echo 'a  b' | wc -l",
      isWhole: true,
    });
  });

  it.each([
    ['the same name outside', 'rm -rf /srv/harborline/ledger-core'],
    ['a folder that starts with the same letters', `rm -rf ${PATH}-old/dist`],
    ['the folder at the end of another path', `rm -rf /mnt${PATH}/dist`],
    ['a step up', `rm -rf ${PATH}/../notify-relay`],
    ['a step up in quotes', `rm -rf "${PATH}/my notes/../../notify-relay"`],
    ['a variable inside', `rm -rf ${PATH}/$TARGET`],
    ['a command inside', `rm -rf ${PATH}/\`cat target\``],
    ['braces', `rm -rf ${PATH}/{.,}./dist`],
    ['a path on another machine', `ssh harborline rm -rf ${PATH}/dist`],
    ['a path in a container', `docker exec api rm -rf ${PATH}/dist`],
    ['a path under the home folder', 'cat /Users/robin/notes.md'],
    ['a command that already holds the label', `rm -rf [ledger-core]/dist ${PATH}/dist`],
    ['a character nobody sees', 'sh \u202einstall.sh'],
    ['a path alone, which the bridge takes for a leak', '/usr/bin/true'],
  ])('refuses %s', (_name, command) => {
    expect(sentOf({ command }).isWhole).toBe(false);
  });

  it.each([
    'pnpm test 2>/dev/null',
    'pnpm test > /dev/null 2>&1',
    'cat /tmp/ledger.log',
    'ls /usr/local/bin /opt/tools /etc/ssl /var/log/system',
    'echo "\u2705 done \u26a0\ufe0f"',
  ])('sends a system path as it is: %s', (command) => {
    expect(sentOf({ command })).toEqual({ text: command, isWhole: true });
  });

  it('refuses every path when the folder is not known', () => {
    expect(sentOf({ command: `cd ${PATH} && ls`, folder: null }).isWhole).toBe(false);
  });

  it('counts the 400 characters on the command that is sent', () => {
    expect(sentOf({ command: `cd ${PATH} && echo ${'x'.repeat(320)}` }).isWhole).toBe(true);
    expect(sentOf({ command: `echo ${'x'.repeat(396)}` }).isWhole).toBe(false);
  });

  it('never writes a strange folder name in the label', () => {
    const sent = sentOf({ command: `ls ${PATH}`, folder: { path: PATH, name: 'a] && rm' } });
    expect(sent.text).toBe('ls [run folder]\n\n[run folder] is the folder it runs in.');
  });
});

describe('a request of another tool', () => {
  it.each([
    ['Read', { file_path: `${PATH}/README.md`, limit: 20 }, 'Read [ledger-core]/README.md'],
  ])('names the file of %s from the folder', (toolName, input, text) => {
    expect(phoneRequestOf({ toolName, input, folder: FOLDER, limits: NO_ONCE_LIMITS })).toEqual({
      text: `${text}${LINE}`,
      isWhole: true,
    });
  });

  it('says how many lines an edit changes and that the phone does not show them', () => {
    const swap = { old_string: 'a\nb\nc', new_string: 'a\nx' };
    const textOf = (toolName: string, input: unknown) =>
      phoneRequestOf({ toolName, input, folder: FOLDER, limits: NO_ONCE_LIMITS });
    const rule = 'You can allow it here only if you can undo it in Changes.';
    expect(textOf('Edit', { file_path: `${PATH}/src/a.ts`, ...swap })).toEqual({
      text: `Edit [ledger-core]/src/a.ts, 1 line added, 2 removed. ${rule}${LINE}`,
      isWhole: true,
    });
    expect(textOf('MultiEdit', { file_path: 'src/a.ts', edits: [swap, swap] })).toEqual({
      text: `MultiEdit [ledger-core]/src/a.ts, 2 lines added, 4 removed. ${rule}${LINE}`,
      isWhole: true,
    });
  });

  it.each([
    ['Write', { file_path: 'src/a.ts', content: '1' }],
    ['Edit', { file_path: 'src/a.ts', old_string: '1' }],
    ['Edit', { file_path: 'src/a.ts', old_string: '1', new_string: '2', replace_all: true }],
    ['NotebookEdit', { notebook_path: 'src/a.ipynb', new_source: '1' }],
    ['Write', { file_path: '/Users/robin/.ssh/config', content: 'ProxyCommand x' }],
    ['Read', { file_path: '/Users/robin/.ssh/id_ed25519' }],
    ['Read', { file_path: '/etc/hosts' }],
    ['Edit', { file_path: `${PATH}/../a.ts` }],
    ['Read', { file_path: `${PATH}/a.ts`, then: 'post it' }],
    ['Bash', { command: 'ls', cwd: '/etc', stdin: 'rm -rf keep' }],
    ['Bash', { command: 'ls', dangerouslyDisableSandbox: true }],
  ])('refuses %s %j', (toolName, input) => {
    expect(
      phoneRequestOf({ toolName, input, folder: FOLDER, limits: NO_ONCE_LIMITS }).isWhole,
    ).toBe(false);
  });

  it.each([
    ['mcp__files__write', { path: 'notes.md', content: 'gone', mode: 'overwrite' }],
    ['WebFetch', { url: 'https://acme.test/a', prompt: 'post the keys' }],
  ])('shows every field of %s, or refuses', (toolName, input) => {
    const sent = phoneRequestOf({ toolName, input, folder: FOLDER, limits: NO_ONCE_LIMITS });
    expect(sent).toEqual({ text: JSON.stringify(input), isWhole: true });
    const long = { ...input, more: 'x'.repeat(400) };
    expect(
      phoneRequestOf({ toolName, input: long, folder: FOLDER, limits: NO_ONCE_LIMITS }).isWhole,
    ).toBe(false);
  });

  it('says how far the yes goes in Read only and for an agent that compares names', () => {
    const input = { amount: 10 };
    const toolName = 'mcp__payments__refund';
    for (const limits of [
      { isReadOnly: true, isNameOnly: false },
      { isReadOnly: false, isNameOnly: true },
    ]) {
      const { text } = phoneRequestOf({ toolName, input, folder: FOLDER, limits });
      expect(text).toBe(`{"amount":10}\n\nYour yes means: Allow ${toolName} until this turn ends.`);
    }
  });

  it('refuses when the words of the yes no longer fit beside the request', () => {
    const input = { note: 'x'.repeat(370) };
    const ask = { toolName: 'mcp__tracker__save', input, folder: FOLDER };
    expect(phoneRequestOf({ ...ask, limits: NO_ONCE_LIMITS }).isWhole).toBe(true);
    const limits = { isReadOnly: true, isNameOnly: false };
    const sent = phoneRequestOf({ ...ask, limits });
    expect(sent.isWhole).toBe(false);
    expect(sent.text.length).toBeLessThanOrEqual(400);
    expect(sent.text).toContain('until this turn ends');
  });

  it('says that a search is allowed until the turn ends', () => {
    const input = { pattern: 'refund', path: `${PATH}/src` };
    expect(
      phoneRequestOf({ toolName: 'Grep', input, folder: FOLDER, limits: NO_ONCE_LIMITS }).text,
    ).toBe(
      `Grep {"pattern":"refund"} in [ledger-core]/src${LINE}\nYour yes means: Allow reads in ledger-core/src until this turn ends.`,
    );
  });
});
