import type { TeamSpot } from './teamSpotOf';

type Params = { readonly spot: Pick<TeamSpot, 'name' | 'isTalk'> };

const BUG_WORDS: ReadonlySet<string> = new Set([
  'bug',
  'bugs',
  'incident',
  'incidents',
  'alert',
  'alerts',
  'errori',
  'segnalazioni',
]);

export const isBugChannel = ({ spot: { name, isTalk } }: Params): boolean =>
  !isTalk &&
  name
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .some((word) => BUG_WORDS.has(word));
