import { useDownloads } from '../hooks/useDownloads';
import { DownloadLink } from './DownloadLink';

const LABEL = 'Download';

type Props = {
  readonly isHidden: boolean;
};

export const NavDownload = ({ isHidden }: Props) => {
  const { platform, urls, versions, primary } = useDownloads();

  return (
    <span className="navDownload onlyFine" data-hidden={isHidden ? '' : undefined} inert={isHidden}>
      {platform === 'other' ? (
        <a className="btn" href="/#install">
          {LABEL}
        </a>
      ) : (
        <DownloadLink
          packageName={primary.packageName}
          location="nav"
          urls={urls}
          versions={versions}
          className="btn"
        >
          {LABEL}
        </DownloadLink>
      )}
    </span>
  );
};
