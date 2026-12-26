// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { editChangesOf } from './editChangesOf';
import { hasUnseenCharacters } from './hasUnseenCharacters';
import { requestToReadOf } from './requestToReadOf';

describe('characters nobody sees', () => {
  it.each([
    ['a blank music sign', 0x1d159],
    ['a blank Khitan filler', 0x16fe4],
    ['a blank Egyptian sign', 0x13441],
    ['a half blank Egyptian sign', 0x13442],
    ['the object sign', 0xfffc],
    ['a code that is no character', 0xfdd0],
    ['a code nobody gave a meaning', 0x0378],
  ])('are marked: %s', (_name, code) => {
    expect(hasUnseenCharacters({ text: `rm -rf dist${String.fromCodePoint(code)}` })).toBe(true);
  });

  it('are marked when they paint over the lines around them', () => {
    const pile = `x${'\u0336\u0335\u0338'.repeat(20)}`;
    expect(hasUnseenCharacters({ text: `echo ${pile}\nrm -rf keep` })).toBe(true);
  });

  it.each([
    ['the indentation of code', `rows = {\n${' '.repeat(24)}'acme': 1,\n}`],
    ['spaces at the end of a line', `echo a${' '.repeat(40)}\necho b`],
    ['a plain warning sign', 'echo "\u2705 done \u26a0\ufe0f"'],
    ['accents written apart', 'echo "cafe\u0301"'],
  ])('are not %s', (_name, text) => {
    expect(hasUnseenCharacters({ text })).toBe(false);
  });

  it('are the many spaces that push a command out of sight', () => {
    expect(hasUnseenCharacters({ text: `ls${' '.repeat(24)}&& rm -rf keep` })).toBe(true);
  });
});

describe('a field of a Bash call', () => {
  it('that leaves the sandbox is told apart', () => {
    const input = { command: 'pnpm test', dangerouslyDisableSandbox: true };
    expect(requestToReadOf({ toolName: 'Bash', input })).toMatchObject({
      text: 'pnpm test',
      isOutsideSandbox: true,
    });
  });

  it('that nobody knows brings the whole input on the card', () => {
    const input = { command: 'ls', stdin: 'rm -rf keep' };
    expect(requestToReadOf({ toolName: 'Bash', input }).text).toContain('rm -rf keep');
  });
});

describe('an edit', () => {
  it('is its changed lines with the ones around them', () => {
    const changes = editChangesOf({
      toolName: 'Edit',
      input: {
        file_path: 'src/refund.ts',
        old_string: 'const a = 1;\nconst b = 2;',
        new_string: 'const a = 1;\nconst b = 3;',
        replace_all: true,
      },
    });
    expect(changes).toEqual({
      path: 'src/refund.ts',
      lines: [
        { kind: 'same', text: 'const a = 1;' },
        { kind: 'del', text: 'const b = 2;' },
        { kind: 'add', text: 'const b = 3;' },
      ],
      note: 'Replaces every match in the file.',
    });
  });

  it('keeps every line of a new file, the blank last one too', () => {
    const content = 'a\n\nb\n';
    const changes = editChangesOf({
      toolName: 'Write',
      input: { file_path: 'a.txt', content },
    });
    expect(changes?.lines.map((line) => line.text).join('\n')).toBe(content);
  });

  it.each([
    ['Edit', { file_path: 'a', old_string: 'x' }],
    ['Edit', { file_path: 'a', old_string: 'x', new_string: 'y', mode: 'force' }],
    ['MultiEdit', { file_path: 'a', edits: [{ old_string: 'x' }] }],
    ['NotebookEdit', { notebook_path: 'a', new_source: 'x' }],
    ['WebFetch', { file_path: 'a', content: 'x' }],
  ])('of another shape stays the whole input: %s %j', (toolName, input) => {
    expect(editChangesOf({ toolName, input })).toBeNull();
    expect(requestToReadOf({ toolName, input }).text).toBe(JSON.stringify(input, null, 2));
  });

  it('that writes over a file shows the lines that go away, and folds the ones that stay', () => {
    const old = Array.from({ length: 30 }, (_, index) => `line ${index}`);
    const changes = editChangesOf({
      toolName: 'Write',
      input: { file_path: 'a.txt', content: old.slice(0, 28).join('\n') },
      present: { kind: 'text', text: old.join('\n') },
    });
    expect(changes?.lines).toEqual([
      { kind: 'note', text: '25 lines stay the same' },
      { kind: 'same', text: 'line 25' },
      { kind: 'same', text: 'line 26' },
      { kind: 'same', text: 'line 27' },
      { kind: 'del', text: 'line 28' },
      { kind: 'del', text: 'line 29' },
    ]);
  });

  it('that writes over a text nobody read says so', () => {
    const input = { file_path: 'a.txt', content: 'x' };
    expect(editChangesOf({ toolName: 'Write', input })?.note).toContain("aren't shown");
    const present = { kind: 'none' } as const;
    expect(editChangesOf({ toolName: 'Write', input, present })?.note).toBe('Writes a new file.');
  });

  it('in several parts says which one replaces every match', () => {
    const changes = editChangesOf({
      toolName: 'MultiEdit',
      input: {
        file_path: 'src/refund.ts',
        edits: [
          { old_string: 'a', new_string: 'b' },
          { old_string: 'cent', new_string: 'euro', replace_all: true },
        ],
      },
    });
    expect(changes?.lines.filter((line) => line.kind === 'note').map((line) => line.text)).toEqual([
      'Change 1 of 2',
      'Change 2 of 2, every match in the file',
    ]);
  });
});
