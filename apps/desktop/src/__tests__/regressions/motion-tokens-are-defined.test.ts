// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..', '..');
const UI_SRC = join(SRC, '..', '..', '..', 'packages', 'ui', 'src');

const SKIPPED: ReadonlySet<string> = new Set(['node_modules', '__tests__', 'generated']);

const TOKEN_REFERENCE = /var\(\s*(--(?:duration|ease|delay|animate)-[a-z0-9-]+)/g;
const TOKEN_DEFINITION = /^\s*(--(?:duration|ease|delay|animate)-[a-z0-9-]+)\s*:/gm;

type NamesParams = {
  readonly text: string;
  readonly pattern: RegExp;
};

const namesIn = ({ text, pattern }: NamesParams): ReadonlyArray<string> =>
  [...text.matchAll(new RegExp(pattern.source, pattern.flags))].map((match) => match[1] ?? '');

type MissingParams = {
  readonly text: string;
  readonly defined: ReadonlySet<string>;
};

const missingIn = ({ text, defined }: MissingParams): ReadonlyArray<string> =>
  namesIn({ text, pattern: TOKEN_REFERENCE }).filter((name) => !defined.has(name));

const isSource = (name: string): boolean =>
  (name.endsWith('.ts') || name.endsWith('.tsx') || name.endsWith('.css')) &&
  !name.endsWith('.test.ts') &&
  !name.endsWith('.test.tsx');

const sources = ({ directory }: { readonly directory: string }): ReadonlyArray<string> => {
  if (!existsSync(directory)) {
    return [];
  }
  return readdirSync(directory).flatMap((entry) => {
    if (SKIPPED.has(entry)) {
      return [];
    }
    const full = join(directory, entry);
    if (statSync(full).isDirectory()) {
      return sources({ directory: full });
    }
    return isSource(entry) ? [full] : [];
  });
};

const styles = readFileSync(join(SRC, 'styles.css'), 'utf8');
const defined: ReadonlySet<string> = new Set(namesIn({ text: styles, pattern: TOKEN_DEFINITION }));

describe('every motion token a style or a class reads is defined', () => {
  it('finds the references a missing token would hide in', () => {
    const sample = 'transition-duration: var(--duration-gone); animation: var(--animate-pane-in)';

    expect(missingIn({ text: sample, defined })).toEqual(['--duration-gone']);
    expect(defined.has('--duration-quick')).toBe(true);
  });

  it('defines every duration, ease, delay and animation token that product code reads', () => {
    const missing = [...sources({ directory: SRC }), ...sources({ directory: UI_SRC })].flatMap(
      (file) =>
        missingIn({ text: readFileSync(file, 'utf8'), defined }).map(
          (name) => `${relative(SRC, file)}: ${name}`,
        ),
    );

    expect(missing).toEqual([]);
  });

  it('keeps the default transition on tokens the styles define', () => {
    expect(styles).toMatch(/--default-transition-duration:\s*var\(--duration-quick\)/);
    expect(styles).toMatch(/--default-transition-timing-function:\s*var\(--ease-enter\)/);
  });
});

describe('the glass lens motion never overrules a transition a component names', () => {
  it('sets the lens transitions inside the components layer, under every utility', () => {
    expect(styles).toMatch(
      /@layer components \{\s*html\[data-material='glass'\] :is\(\.material-lens, \.material-lens-quiet\) \{[^}]*transition-property:/,
    );
  });

  it('feeds the lens spring through the variables a transition utility reads', () => {
    expect(styles).toMatch(/--tw-duration:\s*var\(--duration-quick\), var\(--duration-quick\)/);
    expect(styles).toMatch(/--tw-ease:\s*var\(--ease-enter\), var\(--ease-enter\)/);
  });

  it('keeps the press bloom on the scale property alone', () => {
    expect(styles).toContain('scale: var(--material-bloom)');
    expect(
      styles.match(
        /html\[data-material='glass'\] :is\(\.material-lens, \.material-lens-quiet\) \{/g,
      ),
    ).toHaveLength(1);
  });
});
