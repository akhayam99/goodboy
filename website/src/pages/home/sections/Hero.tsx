import './Hero.css';
import { Capture } from '../../../components/Capture';
import { CtaNote } from '../../../components/CtaNote';
import { DownloadLink } from '../../../components/DownloadLink';
import { Eyebrow } from '../../../components/Eyebrow';
import { StarButton } from '../../../components/StarButton';
import { useDownloads } from '../../../hooks/useDownloads';
import { HOME_HERO } from '../../../lib/HOME_HERO';
import { TOUCH_DOWNLOAD_NOTE } from '../../../lib/TOUCH_DOWNLOAD_NOTE';

const PRIVACY_NOTE =
  'Your code stays on your computer, except for what goes to the providers you connect.';

export const Hero = () => {
  const { platform, urls, versions, primary } = useDownloads();

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="shell heroShell">
        <div className="heroTop">
          <div className="heroText">
            <Eyebrow text="Your subscription, our harness" kind="page" isReveal />
            <h1 id="hero-title" className="heroTitle" data-reveal="">
              The agentic development environment for your coding agents
            </h1>
            <p className="homeLead" data-reveal="">
              Free ADE for developers on macOS and Linux. Run them side by side and let Goodboy pick
              the right model and effort for every step.
            </p>
          </div>
          <div className="heroActions" data-reveal="">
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
              <StarButton location="hero" variant="ghost" />
              {platform === 'other' ? (
                <DownloadLink
                  packageName="appimage"
                  location="hero"
                  urls={urls}
                  versions={versions}
                  className="heroAlt"
                >
                  Download for Linux
                </DownloadLink>
              ) : null}
            </div>
            <div className="ctaRow onlyCoarse heroCtas">
              <StarButton location="hero" variant="touch" />
            </div>
            <CtaNote text={TOUCH_DOWNLOAD_NOTE} isTouchOnly />
            <CtaNote text={PRIVACY_NOTE} />
          </div>
        </div>
        <Capture capture={HOME_HERO} isHero />
      </div>
    </section>
  );
};
