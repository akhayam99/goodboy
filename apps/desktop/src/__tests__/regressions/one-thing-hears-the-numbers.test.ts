// @vitest-environment node
import { join, posix, relative, sep } from 'path';
import { describe, expect, it } from 'vitest';
import { sourceText } from '../helpers/sourceText';
import { treeFiles } from '../helpers/treeFiles';

const READS_A_DIGIT =
  /\/\^?\[1-9\]\$?\/\.test\((?:\w+\.)?key\)|(?:Number|Number\.parseInt|parseInt)\((?:event|e)\.key\b/;

const READS_ENTER = /\bkey [!=]== 'Enter'/;

const HOLDS_A_REQUEST =
  /^features\/(?:decisions|permissions|home|context\/components\/QuestionsTab|session\/components\/(?:SessionNeed|SessionOverviewPane\/NeedsYou))/;

const ASKS = /\b(?:hearsKeys|keyOwnerOf)\(\{/;

const ASKED_BY_ITS_CALLER: Readonly<Record<string, string>> = {
  'features/decisions/decisionKeyActionOf.ts': 'features/decisions/decisionDesk.ts',
  'features/voice/pageKeyOf.ts': 'features/voice/hooks/useFloatKeys/index.ts',
};

const IS_A_TEXT_FIELD: ReadonlySet<string> = new Set([
  'features/decisions/hooks/useDeskField/index.ts',
]);

type PathParams = {
  readonly path: string;
};

const SRC = join(__dirname, '..', '..');

const FILES = treeFiles({ directory: SRC, skipped: new Set(['__tests__', 'MockScene', 'testing']) })
  .map((path) => relative(SRC, path).split(sep).join('/'))
  .filter((path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path));

const textOf = ({ path }: PathParams): string => sourceText({ path: join(SRC, path) });

describe('one thing hears the numbers and Enter', () => {
  it('has no reader of a number key that does not ask who hears it', () => {
    const deaf = FILES.filter((path) => {
      const text = textOf({ path });
      return READS_A_DIGIT.test(text) && !ASKS.test(text) && !(path in ASKED_BY_ITS_CALLER);
    });
    expect(deaf).toEqual([]);
  });

  it('has no card of a request that reads Enter and does not ask', () => {
    const deaf = FILES.filter(
      (path) =>
        HOLDS_A_REQUEST.test(path) &&
        READS_ENTER.test(textOf({ path })) &&
        !ASKS.test(textOf({ path })) &&
        !(path in ASKED_BY_ITS_CALLER) &&
        !IS_A_TEXT_FIELD.has(path),
    );
    expect(deaf).toEqual([]);
  });

  it.each(Object.entries(ASKED_BY_ITS_CALLER))('%s has one caller, which asks', (path, caller) => {
    const module = path.replace(/\.ts$/, '');
    const name = posix.basename(module);
    const callers = FILES.filter((file) => {
      const text = textOf({ path: file });
      const from = new RegExp(`from '(\\.[^']*/${name})'`).exec(text)?.[1];
      return (
        from !== undefined &&
        text.includes(`${name}({`) &&
        posix.join(posix.dirname(file), from) === module
      );
    });
    expect(callers).toEqual([caller]);
    expect(textOf({ path: caller })).toMatch(ASKS);
  });
});
