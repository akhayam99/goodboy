import './Hero.css';
import type { CSSProperties } from 'react';
import { DownloadLink } from '../../../components/DownloadLink';
import { Eyebrow } from '../../../components/Eyebrow';
import { HeroShot } from '../../../components/HeroShot';
import { ProviderLine } from '../../../components/ProviderLine';
import { SendToComputer } from '../../../components/SendToComputer';
import { StarButton } from '../../../components/StarButton';
import { useDownloads } from '../../../hooks/useDownloads';
import { SITE } from '../../../lib/site';

type RiseStyle = CSSProperties & {
  readonly '--i': number;
};

const rise = (index: number): RiseStyle => ({ '--i': index });

export const Hero = () => {
  const { platform, urls, versions, primary } = useDownloads();

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="shell">
        <div className="heroCopy">
          <Eyebrow
            text="Free agentic development environment for macOS and Linux"
            kind="page"
            className="rise"
          />
          <h1 id="hero-title" className="display rise" style={rise(1)}>
            <span className="heroLine">Your subscription</span>{' '}
            <span className="heroLine">Our harness</span>
          </h1>
          <p className="lead rise" style={rise(2)}>
            Run your coding agents side by side and let Goodboy pick the right model and effort for
            every step.
          </p>
          <div className="ctaRow onlyFine rise" style={rise(3)}>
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
          <div className="ctaRow onlyCoarse rise" style={rise(3)}>
            <SendToComputer location="hero" />
            <StarButton location="hero" variant="touchGhost" />
            <a className="heroFeatures" href={SITE.features}>
              Explore the features
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
        <div className="rise" style={rise(4)}>
          <ProviderLine />
        </div>
        <div className="heroFrame rise" style={rise(5)}>
          <HeroShot />
        </div>
      </div>
    </section>
  );
};
