import { persistedPref } from '../../shared/lib/storage-keys';

const MAX_SITES = 200;

type Params = {
  readonly key: string;
};

type WriteParams = {
  readonly sites: ReadonlyArray<string>;
};

type SiteListPref = {
  readonly read: () => ReadonlyArray<string>;
  readonly write: (params: WriteParams) => void;
};

const sitesParser = () => (raw: string) => {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    return undefined;
  }
  return parsed.filter((item): item is string => typeof item === 'string').slice(-MAX_SITES);
};

export const siteListPref = ({ key }: Params): SiteListPref => {
  const pref = persistedPref<ReadonlyArray<string>>({ key, fallback: [], parse: sitesParser() });
  return {
    read: () => pref.read(),
    write: ({ sites }) => pref.write(sites.slice(-MAX_SITES)),
  };
};
