import type { TocItem } from './TocItem';

type Params = {
  readonly html: string;
};

const SECTION = /<h2 id="([^"]+)">([^\n]*)<\/h2>\n/g;
const TEXT_OUTSIDE_TAGS = /(?:^|>)([^<>]*)/g;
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
      [...inner.matchAll(TEXT_OUTSIDE_TAGS)].map(([, text = '']) => text).join(''),
    ),
  }));
