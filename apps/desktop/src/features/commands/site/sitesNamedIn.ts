import { KNOWN_SITES, type KnownSite } from './KNOWN_SITES';
import { siteTokensOf } from './siteTokensOf';

type Params = {
  readonly text: string;
};

export type NamedSite = {
  readonly site: KnownSite;
  readonly from: number;
  readonly to: number;
};

type Name = {
  readonly site: KnownSite;
  readonly keys: ReadonlyArray<string>;
};

const NAMES: ReadonlyArray<Name> = KNOWN_SITES.flatMap((site) =>
  site.names.map((name) => ({ site, keys: siteTokensOf({ text: name }) })),
).sort((left, right) => right.keys.length - left.keys.length);

export const sitesNamedIn = ({ text }: Params): ReadonlyArray<NamedSite> => {
  const tokens = siteTokensOf({ text });
  const found: NamedSite[] = [];
  let at = 0;
  while (at < tokens.length) {
    const start = at;
    const name = NAMES.find(({ keys }) =>
      keys.every((key, offset) => tokens[start + offset] === key),
    );
    if (name === undefined) {
      at += 1;
      continue;
    }
    found.push({ site: name.site, from: start, to: start + name.keys.length });
    at += name.keys.length;
  }
  return found;
};
