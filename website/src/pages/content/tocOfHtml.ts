import type { TocItem } from './TocItem';

type Params = {
  readonly html: string;
};

const SECTION = /<h2 id="([^"]+)">([^\n]*)<\/h2>\n/g;
const TAG = /<[^<>]*>/g;
const BRACKET = /[<>]/g;
const ENTITIES: readonly (readonly [string, string])[] = [
  ['&quot;', '"'],
  ['&#39;', "'"],
  ['&lt;', '<'],
  ['&gt;', '>'],
  ['&amp;', '&'],
];

export const tocOfHtml = ({ html }: Params): readonly TocItem[] =>
  [...html.matchAll(SECTION)].map(([, id = '', inner = '']) => ({
    id,
    title: ENTITIES.reduce(
      (text, [entity, character]) => text.replaceAll(entity, character),
      inner.replace(TAG, '').replace(BRACKET, ''),
    ),
  }));
