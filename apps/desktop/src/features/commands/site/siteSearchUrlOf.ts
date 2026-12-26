import { KNOWN_SITES, type KnownSite } from './KNOWN_SITES';
import { sitesNamedIn } from './sitesNamedIn';

type Params = {
  readonly spoken: string;
  readonly search: string;
};

type SpokenParams = Pick<Params, 'spoken'>;

const PREFIX = /^(?:https?:\/\/)?(?:www\.)?/iu;

const bareHostOf = ({ spoken }: SpokenParams): string =>
  spoken.trim().replace(PREFIX, '').split('/')[0]?.toLowerCase() ?? '';

const siteOf = ({ spoken }: SpokenParams): KnownSite | undefined => {
  const host = bareHostOf({ spoken });
  const addressed = KNOWN_SITES.find(({ url }) => bareHostOf({ spoken: url }) === host);
  if (addressed !== undefined) {
    return addressed;
  }
  const [only, ...others] = sitesNamedIn({ text: spoken });
  return others.length === 0 ? only?.site : undefined;
};

export const siteSearchUrlOf = ({ spoken, search }: Params): string | null => {
  const searchUrl = siteOf({ spoken })?.searchUrl;
  const query = search.trim();
  return searchUrl === undefined || query === ''
    ? null
    : `${searchUrl}${encodeURIComponent(query)}`;
};
