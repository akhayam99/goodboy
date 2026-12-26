import './Hero.css';
import { CtaNote } from '../../../components/CtaNote';
import { DownloadLink } from '../../../components/DownloadLink';
import { Landscape } from '../../../components/Landscape';
import { Shot } from '../../../components/Shot';
import { StarButton } from '../../../components/StarButton';
import { StarProof } from '../../../components/StarProof';
import { useDownloads } from '../../../hooks/useDownloads';
import { TOUCH_DOWNLOAD_NOTE } from '../../../lib/TOUCH_DOWNLOAD_NOTE';

const PRIVACY_NOTE =
  'Your code stays on your computer, except for what goes to the providers you connect.';

export const Hero = () => {
  const { platform, urls, versions, primary } = useDownloads();

  return (
    <section className="hero" aria-labelledby="hero-title">
      <Landscape time="dawn" kind="hero" isPriority />
      <div className="shell heroShell">
        <div className="heroHead">
          <h1 id="hero-title" className="heroTitle">
            The agentic development environment for your coding agents
          </h1>
          <p className="heroLead">
            Free ADE for developers on macOS and Linux. Hand over a task and get back a branch you
            can merge.
          </p>
          <div className="ctaRow onlyFine heroCtas">
            <DownloadLink
              packageName={primary.packageName}
              location="hero"
              urls={urls}
              versions={versions}
              className="btn"
            >
              {primary.label}
            </DownloadLink>
            {platform === 'other' ? (
              <DownloadLink
                packageName="appimage"
                location="hero"
                urls={urls}
                versions={versions}
                className="btn glass"
              >
                Download for Linux
              </DownloadLink>
            ) : null}
            <StarButton location="hero" variant="glass" />
          </div>
          <div className="ctaRow onlyCoarse heroCtas">
            <StarButton location="hero" variant="touch" />
          </div>
          <div className="heroNotes">
            <CtaNote text={TOUCH_DOWNLOAD_NOTE} isTouchOnly />
            <StarProof />
            <CtaNote text={PRIVACY_NOTE} />
          </div>
        </div>
        <div className="heroShot" data-hero-capture="">
          <Shot id="hero" sizes="(min-width: 1360px) 1280px, 94vw" isPriority />
        </div>
      </div>
    </section>
  );
};
