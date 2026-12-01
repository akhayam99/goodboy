import { STORAGE_KEYS, persistedPref } from '../../shared/lib/storage-keys';

const MAX_SITES = 200;

const sitesParser = () => (raw: string) => {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    return undefined;
  }
  return parsed.filter((item): item is string => typeof item === 'string').slice(-MAX_SITES);
};

type WriteParams = {
  readonly sites: ReadonlyArray<string>;
};

const pref = persistedPref<ReadonlyArray<string>>({
  key: STORAGE_KEYS.browserSignInNotice,
  fallback: [],
  parse: sitesParser(),
});

export const signInNoticePref = {
  read: (): ReadonlyArray<string> => pref.read(),
  write: ({ sites }: WriteParams): void => pref.write(sites.slice(-MAX_SITES)),
};
