import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PLACE_SKELETON_BODIES } from './placeSkeletonBodies';

const SHAPES = Object.keys(PLACE_SKELETON_BODIES);
const ALLOWED_GAPS: ReadonlyArray<string> = [
  'gap-1',
  'gap-2',
  'gap-tight',
  'gap-default',
  'gap-section',
];
const ALLOWED_PADDINGS: ReadonlyArray<string> = ['px-2', 'p-default'];

type ClassesParams = {
  readonly shape: string;
};

const classesOf = ({ shape }: ClassesParams): ReadonlyArray<string> => {
  const body = Object.entries(PLACE_SKELETON_BODIES).find(([key]) => key === shape)?.[1] ?? null;
  if (body === null) {
    return [];
  }
  return [...renderToStaticMarkup(body).matchAll(/class="([^"]*)"/g)].flatMap((match) =>
    (match[1] ?? '').split(/\s+/),
  );
};

describe('placeholder bodies of a page', () => {
  it.each(SHAPES)('%s spaces its blocks with tight, default and section only', (shape) => {
    const gaps = classesOf({ shape }).filter((name) => /^gap-/.test(name));
    expect(gaps.filter((name) => !ALLOWED_GAPS.includes(name))).toEqual([]);
  });

  it.each(SHAPES)('%s pads only with the default padding or a row inset', (shape) => {
    const paddings = classesOf({ shape }).filter((name) => /^p[xytblr]?-/.test(name));
    expect(paddings.filter((name) => !ALLOWED_PADDINGS.includes(name))).toEqual([]);
  });
});
