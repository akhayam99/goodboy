import type { ReactNode } from 'react';
import type { AssetVersions } from '../lib/assetVersions';
import type { DownloadLocation } from '../lib/DownloadLocation';
import { downloadTrack } from '../lib/downloadTrack';
import type { AssetKind, AssetUrls } from '../lib/downloads';

type Props = {
  readonly packageName: AssetKind;
  readonly location: DownloadLocation;
  readonly urls: AssetUrls;
  readonly versions: AssetVersions;
  readonly className?: string;
  readonly children: ReactNode;
};

export const DownloadLink = ({
  packageName,
  location,
  urls,
  versions,
  className,
  children,
}: Props) => (
  <a
    className={className}
    href={urls[packageName]}
    data-download
    {...downloadTrack({
      os: packageName === 'dmg' ? 'macos' : 'linux',
      packageName,
      location,
      version: versions[packageName],
    })}
  >
    {children}
  </a>
);
