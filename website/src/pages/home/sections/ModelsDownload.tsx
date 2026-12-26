import { DownloadLink } from '../../../components/DownloadLink';
import { useDownloads } from '../../../hooks/useDownloads';

const LABEL = 'Download Goodboy and sign in with your own plans';

export const ModelsDownload = () => {
  const { platform, urls, versions, primary } = useDownloads();

  return (
    <div className="ctaRow onlyFine modelsCta" data-reveal="">
      {platform === 'other' ? (
        <a className="btn" href="#install">
          {LABEL}
        </a>
      ) : (
        <DownloadLink
          packageName={primary.packageName}
          location="models"
          urls={urls}
          versions={versions}
          className="btn"
        >
          {LABEL}
        </DownloadLink>
      )}
    </div>
  );
};
