// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { productSources } from './scanControls';

const CLASS_LIST = /'[^'\n]*'|"[^"\n]*"|`[^`]*`/g;
const CLASS_CALL = /\bcn\(|\w*[cC]lassName=\{/g;
const TEXT_CONSTANT = /\bconst ([A-Z][A-Z\d_]*) =\s*('[^'\n]*'|"[^"\n]*"|`[^`]*`)/g;
const CONTAINER = /(?<![\w:-])@container(?:\/([\w-]+))?(?![\w/-])/g;
const QUESTION =
  /@(?:max-|min-)?(?:\[[^\]\s]+\]|3xs|2xs|xs|sm|md|lg|\d?xl)(?:\/([\w-]+))?:[^\s'"`]+/g;

type TextParams = {
  readonly text: string;
};

type CallParams = TextParams & {
  readonly start: number;
};

const callAt = ({ text, start }: CallParams): string => {
  const open = text[start] ?? '';
  const close = open === '(' ? ')' : '}';
  let depth = 0;
  for (let at = start; at < text.length; at += 1) {
    if (text[at] === open) {
      depth += 1;
    }
    if (text[at] === close) {
      depth -= 1;
    }
    if (depth === 0) {
      return text.slice(start, at + 1);
    }
  }
  return text.slice(start);
};

const classesOf = ({ text }: TextParams): ReadonlyArray<string> => {
  const constants = [...text.matchAll(TEXT_CONSTANT)];
  const calls = [...text.matchAll(CLASS_CALL)].map((match) =>
    callAt({ text, start: match.index + match[0].length - 1 }),
  );
  const read = calls.map((call) =>
    constants
      .filter(([, name = '']) => new RegExp(`\\b${name}\\b`).test(call))
      .reduce((all, [, , value = '']) => `${all} ${value}`, call),
  );
  return [...read, ...[...text.matchAll(CLASS_LIST)].map(([list]) => list)];
};

const selfAsked = ({ text }: TextParams): ReadonlyArray<string> => {
  const found = classesOf({ text }).flatMap((classes) => {
    const names = [...classes.matchAll(CONTAINER)].map(([, name]) => name);
    if (names.length === 0) {
      return [];
    }
    return [...classes.matchAll(QUESTION)]
      .filter(([, name]) => name === undefined || names.includes(name))
      .map(([question]) => question);
  });
  return [...new Set(found)];
};

describe('an element that is a container never asks for its own width', () => {
  it('finds the pair in one list, in one call and through a constant', () => {
    const one = '<div className="@container grid @[880px]:grid-cols-2" />';
    const call = "cn('@container/card flex', isWide && '@max-[640px]/card:hidden')";
    const constant = "const FRAME = '@container p-1';\n<p className={cn(FRAME, '@sm:p-2')} />";
    expect(selfAsked({ text: one })).toEqual(['@[880px]:grid-cols-2']);
    expect(selfAsked({ text: call })).toEqual(['@max-[640px]/card:hidden']);
    expect(selfAsked({ text: constant })).toEqual(['@sm:p-2']);
  });

  it('leaves alone a child that asks its container, and a question to another container', () => {
    const child = '<div className="@container"><p className="@[880px]:hidden" /></div>';
    const other = '<div className="@container/card @[880px]/page:p-2" />';
    expect(selfAsked({ text: child })).toEqual([]);
    expect(selfAsked({ text: other })).toEqual([]);
  });

  it('holds in the app and in the design system', () => {
    const files = productSources().filter(({ text }) => text.includes('@container'));
    expect(files.length).toBeGreaterThan(20);
    const broken = files.flatMap(({ path, text }) =>
      selfAsked({ text }).map((question) => `${path}: ${question}`),
    );
    expect(
      broken,
      `An element can't ask for its own width: the class follows the container outside it, and its children follow this one. Put @container on a wrapper (docs/styling.md).\n${broken.join('\n')}`,
    ).toEqual([]);
  });
});
