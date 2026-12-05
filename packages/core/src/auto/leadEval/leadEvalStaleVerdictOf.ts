type StaleParams = {
  readonly key: string;
  readonly since: string;
  readonly current: string;
};

type VersionParams = {
  readonly version: string;
};

const ALLOWED_KEYS: ReadonlySet<string> = new Set([
  'answer.plan',
  'typo.plan',
  'small.plan',
  'small.run',
  'area.plan',
  'area.run',
  'chain.plan',
  'ordered.plan',
]);

const ALLOWED_BEFORE = '0.50.4';

const versionPartsOf = ({ version }: VersionParams): ReadonlyArray<number> =>
  version.split('.').map(Number);

export const leadEvalStaleVerdictOf = ({ key, since, current }: StaleParams): 'ok' | 'expired' => {
  const [currentMajor = 0, currentMinor = 0, currentPatch = 0] = versionPartsOf({
    version: current,
  });
  const [sinceMajor = 0, sinceMinor = 0, sincePatch = 0] = versionPartsOf({ version: since });
  const [limitMajor = 0, limitMinor = 0, limitPatch = 0] = versionPartsOf({
    version: ALLOWED_BEFORE,
  });
  const isAllowed =
    ALLOWED_KEYS.has(key) &&
    (currentMajor < limitMajor ||
      (currentMajor === limitMajor &&
        (currentMinor < limitMinor || (currentMinor === limitMinor && currentPatch < limitPatch))));
  if (isAllowed) {
    return 'ok';
  }
  const isOneReleaseBehind =
    currentMajor === sinceMajor && currentMinor === sinceMinor && currentPatch - sincePatch <= 1;
  return isOneReleaseBehind ? 'ok' : 'expired';
};
