import { isInstalledRelease } from './isInstalledRelease';
import { isNewerRelease } from './isNewerRelease';
import type { ReleaseEntry } from './parseChangelog';

type Params = {
  readonly release: ReleaseEntry;
  readonly dateLabel: string | null;
  readonly installedVersion: string | null;
};

export const releaseMeta = ({ release, dateLabel, installedVersion }: Params): string => {
  const isInstalled = isInstalledRelease({ tag: release.version, installed: installedVersion });
  const isInTheUpdate = isNewerRelease({ tag: release.version, installed: installedVersion });
  return [dateLabel, isInstalled ? 'Installed' : null, isInTheUpdate ? 'In the update' : null]
    .filter((part): part is string => part !== null)
    .join(' · ');
};
