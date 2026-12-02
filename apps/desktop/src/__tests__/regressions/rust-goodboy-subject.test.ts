// @vitest-environment node
import { readFileSync, readdirSync, statSync } from 'fs';
import { join, relative, sep } from 'path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = join(__dirname, '..', '..', '..', '..', '..');
const RUST_ROOT = join(REPO_ROOT, 'apps', 'desktop', 'src-tauri', 'src');
const AGENT_READ_FOLDER = 'query_bridge';

const NOT_A_SUBJECT = [
  'agent',
  'and',
  'app',
  'at',
  'call',
  'folder',
  'for',
  'history',
  'in',
  'itself',
  'made',
  'meeting',
  'offered',
  'on',
  'or',
  'query',
  'root',
  'saved',
  'that',
  'to',
  'window',
  'with',
];

const GOODBOY_SUBJECT = new RegExp(
  `"[^"\\n]*(?<!\\bWhat )\\bGoodboy (?!(?:${NOT_A_SUBJECT.join('|')})\\b)[a-z]+\\b[^"\\n]*"`,
  'i',
);

type TextParams = {
  readonly text: string;
};

const isCaught = ({ text }: TextParams): boolean => GOODBOY_SUBJECT.test(text);

type LinesParams = {
  readonly lines: ReadonlyArray<string>;
};

type NumberedLine = {
  readonly line: string;
  readonly number: number;
};

type TestModuleParams = LinesParams & {
  readonly index: number;
};

const isTestModuleAt = ({ lines, index }: TestModuleParams): boolean => {
  if ((lines[index] ?? '').trim() !== '#[cfg(test)]') {
    return false;
  }
  const next = lines.slice(index + 1).find((line) => !line.trim().startsWith('#['));
  return next != null && /^(?:pub(?:\([a-z]+\))? )?mod /.test(next.trim());
};

const productionLines = ({ lines }: LinesParams): ReadonlyArray<NumberedLine> => {
  const kept: NumberedLine[] = [];
  let index = 0;
  while (index < lines.length) {
    if (!isTestModuleAt({ lines, index })) {
      kept.push({ line: lines[index] ?? '', number: index + 1 });
      index += 1;
      continue;
    }
    const moduleLine = lines.findIndex(
      (line, at) => at > index && /^(?:pub(?:\([a-z]+\))? )?mod /.test(line.trim()),
    );
    if ((lines[moduleLine] ?? '').trim().endsWith(';')) {
      index = moduleLine + 1;
      continue;
    }
    const close = lines.findIndex((line, at) => at > moduleLine && line === '}');
    index = close === -1 ? lines.length : close + 1;
  }
  return kept;
};

type WalkParams = {
  readonly directory: string;
};

const walk = ({ directory }: WalkParams): ReadonlyArray<string> =>
  readdirSync(directory).flatMap((entry) => {
    const full = join(directory, entry);
    if (statSync(full).isDirectory()) {
      const isSkipped =
        entry === 'tests' || entry === 'test_support' || entry === AGENT_READ_FOLDER;
      return isSkipped ? [] : walk({ directory: full });
    }
    return entry.endsWith('.rs') && !entry.startsWith('tests') ? [full] : [];
  });

const measure = (): ReadonlyArray<string> =>
  walk({ directory: RUST_ROOT }).flatMap((path) => {
    const file = relative(REPO_ROOT, path).split(sep).join('/');
    return productionLines({ lines: readFileSync(path, 'utf8').split('\n') })
      .filter(({ line }) => isCaught({ text: line }))
      .map(({ number }) => `${file}:${number}`);
  });

const REVERTED_STRINGS = [
  'Goodboy has no access to the calendars on this Mac',
  'This personal API key is missing the access Goodboy needs. Recreate it with the repo scope.',
  "Goodboy can't reach github.com. Check your connection, then try again.",
  "Goodboy can't verify the certificate github.com presented.",
  'Goodboy could not verify this personal API key.',
  'The gh CLI stopped responding, so Goodboy gave up waiting.',
  'Goodboy cannot find the gh CLI. Install it from cli.github.com.',
  'the ignore file is read only, so Goodboy left it alone',
  'and {detail} Goodboy changes nothing until it is settled: check git status.',
  'Goodboy does not see this process anymore.',
  'so Goodboy did not start the {action}. Update Claude Code.',
  'Claude Code {version} has no {action} command Goodboy can call.',
  '{binary} is not a binary Goodboy drives',
  'because Goodboy has no way to keep it read-only there',
  'Goodboy does not borrow the gh sign-in to load them, so add a key',
  'the destination is not a folder Goodboy can clone into',
  'Goodboy could not reach the host',
  'bitbucket rejected the credentials. goodboy signs every call with http basic auth',
  'slack rejected the token. goodboy signs every call with the user token you pasted',
  'this is a bot token. goodboy needs the user token, the one that starts with xoxp-',
  'your branch changed before Goodboy could move it, so nothing was changed',
  'your branch changed while Goodboy was moving it, so the files were put back',
  'the fix changes a submodule, and Goodboy never lands a submodule in your working tree',
  'the fix holds a merge commit, and Goodboy never lands a merge in your working tree',
  'your branch changed while Goodboy was landing the fix, so nothing more was changed',
  'files of the fix changed while Goodboy was landing it, so they were left as they are',
];

describe('Rust strings the user reads never use Goodboy as the subject', () => {
  it('has none outside the agent-read folder, and no baseline to spend', () => {
    expect(measure()).toEqual([]);
  });

  it.each(REVERTED_STRINGS)('catches the string this unit rewrote: %s', (text) => {
    expect(isCaught({ text: `"${text}"` })).toBe(true);
  });

  it.each([
    'Goodboy is a tool',
    'the files were left, so Goodboy left it alone',
    'Goodboy never lands a merge here',
    'Goodboy drives this binary',
  ])('catches any verb after Goodboy: %s', (text) => {
    expect(isCaught({ text: `"${text}"` })).toBe(true);
  });

  it.each([
    'Restart Goodboy to try again.',
    'Calendar access is off for Goodboy.',
    'Written with Goodboy',
    'the calendar link id is not one Goodboy made',
    'This Goodboy for iPhone is too old for this Mac.',
    'This is Goodboy itself.',
    'it was written by an older Goodboy that did not record its branch',
    'Allow System Audio Recording for Goodboy in System Settings',
    'What Goodboy does is shown elsewhere',
    'goodboy folder unavailable: {0}',
    'goodboy root unavailable: {0}',
    'goodboy history copy v1',
  ])('leaves Goodboy as an object or a name alone: %s', (text) => {
    expect(isCaught({ text: `"${text}"` })).toBe(false);
  });

  it('keeps scanning after a test-only helper that is not a module', () => {
    const lines = [
      'fn a() {}',
      '#[cfg(test)]',
      'fn helper() {}',
      'fn b() { err("Goodboy can\'t reach it") }',
    ];
    expect(productionLines({ lines }).map(({ number }) => number)).toEqual([1, 2, 3, 4]);
  });

  it('skips a test module wherever it sits and scans the code after it', () => {
    const lines = [
      'fn a() {}',
      '#[cfg(test)]',
      'mod tests {',
      '    fn t() { err("Goodboy can\'t reach it") }',
      '}',
      'fn b() { err("Goodboy gave up") }',
    ];
    expect(productionLines({ lines }).map(({ number }) => number)).toEqual([1, 6]);
  });

  it('skips a test module declared in its own file', () => {
    const lines = ['fn a() {}', '#[cfg(test)]', 'mod tests;', 'fn b() {}'];
    expect(productionLines({ lines }).map(({ number }) => number)).toEqual([1, 4]);
  });

  it('catches a bad string after a mid-file test helper', () => {
    const lines = [
      '#[cfg(test)]',
      'fn helper() {}',
      '#[error("Goodboy changes nothing until it is settled")]',
    ];
    const hits = productionLines({ lines }).filter(({ line }) => isCaught({ text: line }));
    expect(hits.map(({ number }) => number)).toEqual([3]);
  });
});
