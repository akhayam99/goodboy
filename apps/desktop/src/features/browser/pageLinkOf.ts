import { STOP_WORDS } from '../commands/resolve/stopWords';
import { wordScoreOf } from '../commands/resolve/wordScoreOf';
import { wordsOf } from '../commands/resolve/wordsOf';
import type { BrowserPageLink } from './types';

type Params = {
  readonly links: ReadonlyArray<BrowserPageLink>;
  readonly position?: number | undefined;
  readonly words?: string | undefined;
};

type ListParams = Pick<Params, 'links'>;

type ScoreParams = {
  readonly link: BrowserPageLink;
  readonly wanted: ReadonlyArray<string>;
};

const LINK_NOUNS: ReadonlySet<string> = new Set([
  'one',
  'about',
  'called',
  'titled',
  'link',
  'video',
  'result',
  'article',
  'quello',
  'quella',
  'parla',
  'risultato',
  'articolo',
]);

const SAME_WORD = 0.7;
const MIN_SHARE = 0.5;
const MIN_TITLE_LENGTH = 15;
const HEADING_RANK = 0.02;
const IN_VIEW_RANK = 0.01;

const listedOf = ({ links }: ListParams): ReadonlyArray<BrowserPageLink> => {
  const headings = links.filter((link) => link.isHeading);
  return headings.length > 0
    ? headings
    : links.filter((link) => link.title.length >= MIN_TITLE_LENGTH);
};

const shareOf = ({ link, wanted }: ScoreParams): number => {
  const title = wordsOf({ text: link.title });
  const found = wanted.filter((word) =>
    title.some((target) => wordScoreOf({ spoken: word, target }) >= SAME_WORD),
  );
  return found.length / wanted.length;
};

type RankParams = {
  readonly link: BrowserPageLink;
  readonly share: number;
};

const linkRankOf = ({ link, share }: RankParams): number =>
  share + (link.isHeading ? HEADING_RANK : 0) + (link.isInView ? IN_VIEW_RANK : 0);

export const pageLinkOf = ({ links, position, words = '' }: Params): BrowserPageLink | null => {
  const wanted = wordsOf({ text: words }).filter(
    (word) => !STOP_WORDS.has(word) && !LINK_NOUNS.has(word),
  );
  if (position !== undefined) {
    const listed = listedOf({ links });
    const first = Math.max(
      0,
      listed.findIndex((link) => link.isInView),
    );
    const ahead = listed.slice(first);
    const counted = [
      ...ahead.filter((link) => link.isInView),
      ...ahead.filter((link) => !link.isInView),
    ];
    return counted[position - 1] ?? null;
  }
  if (wanted.length === 0) {
    return null;
  }
  const [best] = links
    .map((link) => ({ link, share: shareOf({ link, wanted }) }))
    .filter(({ share }) => share >= MIN_SHARE)
    .sort((left, right) => linkRankOf(right) - linkRankOf(left));
  return best?.link ?? null;
};
