type StaleParams = {
  readonly since: string;
  readonly current: string;
};

type VersionParams = {
  readonly version: string;
};

const partsOf = ({ version }: VersionParams): ReadonlyArray<number> =>
  version.split('.').map(Number);

export const leadEvalStaleVerdictOf = ({ since, current }: StaleParams): 'ok' | 'expired' => {
  const [currentMajor = 0, currentMinor = 0, currentPatch = 0] = partsOf({ version: current });
  const [sinceMajor = 0, sinceMinor = 0, sincePatch = 0] = partsOf({ version: since });
  const isOneReleaseBehind =
    currentMajor === sinceMajor && currentMinor === sinceMinor && currentPatch - sincePatch <= 1;
  return isOneReleaseBehind ? 'ok' : 'expired';
};
