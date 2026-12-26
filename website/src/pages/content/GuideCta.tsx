import { Landscape } from '../../components/Landscape';
import { StarButton } from '../../components/StarButton';
import { SITE } from '../../lib/site';
import type { GuideCta as GuideCtaData } from './Guide';

type Props = {
  readonly cta: GuideCtaData;
};

export const GuideCta = ({ cta }: Props) => (
  <section className="guideSection guideCta scape" aria-labelledby="guide-cta">
    <Landscape time="dawn" />
    <div className="prose">
      <h2 id="guide-cta">{cta.heading}</h2>
      <p>{cta.lead}</p>
    </div>
    <div className="ctaRow">
      <a className="btn" href="/#install">
        Download Goodboy
      </a>
      <StarButton location="guide" variant="glass" />
      <a className="refLink" href={SITE.features}>
        All features
      </a>
    </div>
  </section>
);
