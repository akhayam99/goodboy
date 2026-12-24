import type { GuideSection } from './guideSection';
import { plainGuideText } from './plainGuideText';

type Params = {
  readonly chapterId: string;
  readonly source: string;
};

type Place = {
  readonly page: string;
  readonly section: string;
  readonly subsection: string;
};

type HeadParams = {
  readonly line: string;
  readonly place: Place;
};

type BlockParams = {
  readonly chapterId: string;
  readonly place: Place;
  readonly lines: ReadonlyArray<string>;
};

const CONTRIBUTOR_PART = '\n## Under the hood';
const BULLET = '- ';
const NOT_PROSE: ReadonlyArray<string> = ['<', '![', '|', '#'];

const placeAfter = ({ line, place }: HeadParams): Place | null => {
  if (line.startsWith('# ')) {
    return { page: plainGuideText({ markdown: line.slice(2) }), section: '', subsection: '' };
  }
  if (line.startsWith('### ')) {
    return { ...place, section: plainGuideText({ markdown: line.slice(4) }), subsection: '' };
  }
  if (line.startsWith('#### ')) {
    return { ...place, subsection: plainGuideText({ markdown: line.slice(5) }) };
  }
  return null;
};

const guideBlockOf = ({ chapterId, place, lines }: BlockParams): ReadonlyArray<GuideSection> => {
  const joined = lines.join(' ').trim();
  const text = plainGuideText({
    markdown: joined.startsWith(BULLET) ? joined.slice(BULLET.length) : joined,
  });
  if (text === '' || place.page === '') {
    return [];
  }
  const heading = [place.section, place.subsection].filter((part) => part !== '').join(': ');
  return [
    {
      source: 'feature',
      chapterId,
      page: place.page,
      heading: heading === '' ? place.page : heading,
      text,
    },
  ];
};

export const featureSectionsOf = ({ chapterId, source }: Params): ReadonlyArray<GuideSection> => {
  const cut = source.indexOf(CONTRIBUTOR_PART);
  const body = cut < 0 ? source : source.slice(0, cut);
  const sections: Array<GuideSection> = [];
  let place: Place = { page: '', section: '', subsection: '' };
  let lines: Array<string> = [];
  const flush = (): void => {
    sections.push(...guideBlockOf({ chapterId, place, lines }));
    lines = [];
  };
  for (const line of body.split('\n')) {
    const next = placeAfter({ line, place });
    if (next !== null) {
      flush();
      place = next;
      continue;
    }
    const trimmed = line.trim();
    if (trimmed === '' || NOT_PROSE.some((mark) => trimmed.startsWith(mark))) {
      flush();
      continue;
    }
    if (trimmed.startsWith(BULLET)) {
      flush();
    }
    lines.push(trimmed);
  }
  flush();
  return sections;
};
