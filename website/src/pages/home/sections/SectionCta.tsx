import './SectionCta.css';
import { CtaNote } from '../../../components/CtaNote';
import { DownloadLink } from '../../../components/DownloadLink';
import { StarButton } from '../../../components/StarButton';
import { useDownloads } from '../../../hooks/useDownloads';
import { TOUCH_DOWNLOAD_NOTE } from '../../../lib/TOUCH_DOWNLOAD_NOTE';

const LABEL = 'Download Goodboy';

type Props = {
  readonly location: 'review' | 'models' | 'local';
  readonly note: string;
};

export const SectionCta = ({ location, note }: Props) => {
  const { platform, urls, versions, primary } = useDownloads();

  return (
    <div className="sectionCta" data-reveal="">
      <div className="sectionCtaBlock onlyFine">
        {platform === 'other' ? (
          <a className="btn" href="#install">
            {LABEL}
          </a>
        ) : (
          <DownloadLink
            packageName={primary.packageName}
            location={location}
            urls={urls}
            versions={versions}
            className="btn"
          >
            {LABEL}
          </DownloadLink>
        )}
        <CtaNote text={note} />
      </div>
      <div className="sectionCtaBlock onlyCoarse">
        <StarButton location={location} variant="touch" />
        <CtaNote text={TOUCH_DOWNLOAD_NOTE} />
      </div>
    </div>
  );
};
