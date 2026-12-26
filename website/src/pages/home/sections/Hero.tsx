import './Hero.css';
import { CtaNote } from '../../../components/CtaNote';
import { DownloadLink } from '../../../components/DownloadLink';
import { Eyebrow } from '../../../components/Eyebrow';
import { StarButton } from '../../../components/StarButton';
import { useDownloads } from '../../../hooks/useDownloads';
import { SITE } from '../../../lib/site';
import { TOUCH_DOWNLOAD_NOTE } from '../../../lib/TOUCH_DOWNLOAD_NOTE';
import { trackAttributes } from '../../../lib/trackAttributes';
import { LiveRun } from './run/LiveRun';

const PRIVACY_NOTE =
  'Your code stays on your computer, except for what goes to the providers you connect.';

export const Hero = () => {
  const { platform, urls, versions, primary } = useDownloads();

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="shell heroShell">
        <div className="heroHead">
          <Eyebrow text="Your subscription, our harness" kind="page" isReveal />
          <h1 id="hero-title" className="heroTitle" data-reveal="">
            The agentic development environment for your coding agents
          </h1>
        </div>
        <div className="heroRow">
          <p className="homeLead" data-reveal="">
            Free ADE for developers on macOS and Linux. Hand over a task and get back a branch you
            can merge.
          </p>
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
            </div>
            <div className="ctaRow onlyCoarse heroCtas">
              <StarButton location="hero" variant="touch" />
            </div>
            <CtaNote text={TOUCH_DOWNLOAD_NOTE} isTouchOnly />
            <p className="heroAlts onlyFine">
              <a
                href={SITE.demo}
                {...trackAttributes({ event: 'demo_click', params: { cta_location: 'hero' } })}
              >
                Try it in your browser
              </a>
              {platform === 'other' ? (
                <DownloadLink
                  packageName="appimage"
                  location="hero"
                  urls={urls}
                  versions={versions}
                >
                  Download for Linux
                </DownloadLink>
              ) : null}
            </p>
          </div>
        </div>
        <div className="heroRun">
          <LiveRun />
        </div>
        <div className="heroNote">
          <CtaNote text={PRIVACY_NOTE} />
        </div>
      </div>
    </section>
  );
};
