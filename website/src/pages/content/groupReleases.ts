import { isPatchRelease } from '../../prerender/isPatchRelease';
import type { ReleaseSummary } from './ReleaseSummary';

type ReleaseGroup = {
  readonly main: ReleaseSummary;
  readonly patches: readonly ReleaseSummary[];
};

type Params = {
  readonly releases: readonly ReleaseSummary[];
};

const minorOf = ({ version }: ReleaseSummary) => version.split('.').slice(0, 2).join('.');

export const groupReleases = ({ releases }: Params): readonly ReleaseGroup[] => {
  const minors = [...new Set(releases.map(minorOf))];
  return minors.flatMap((minor) => {
    const members = releases.filter((release) => minorOf(release) === minor);
    const main =
      members.find((release) => !isPatchRelease({ version: release.version })) ?? members[0];
    return main === undefined
      ? []
      : [{ main, patches: members.filter((release) => release !== main) }];
  });
};
