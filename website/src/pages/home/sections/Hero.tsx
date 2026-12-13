import './Hero.css';
import { Capture } from '../../../components/Capture';
import { DownloadLink } from '../../../components/DownloadLink';
import { Eyebrow } from '../../../components/Eyebrow';
import { StarButton } from '../../../components/StarButton';
import { useDownloads } from '../../../hooks/useDownloads';
import { HOME_HERO } from '../../../lib/HOME_HERO';
import { SITE } from '../../../lib/site';
import { trackAttributes } from '../../../lib/trackAttributes';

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
              Free ADE for developers on macOS and Linux: run your coding agents side by side and
              let Goodboy pick the right model and effort for every step.
            </p>
          </div>
          <div className="ctaRow onlyFine heroCtas" data-reveal="">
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
                Linux build
              </DownloadLink>
            ) : null}
          </div>
          <div className="ctaRow onlyCoarse heroCtas" data-reveal="">
            <a
              className="btn"
              href={SITE.demo}
              {...trackAttributes({ event: 'demo_click', params: { cta_location: 'hero' } })}
            >
              Try the live demo
            </a>
            <StarButton location="hero" variant="short" />
          </div>
        </div>
        <Capture capture={HOME_HERO} isHero />
      </div>
    </section>
  );
};
