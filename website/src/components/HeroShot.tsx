import './HeroShot.css';
import { HERO_SOURCE } from '../lib/HERO_SOURCE';
import { MockStage } from '../mocks/MockStage';

const ALT =
  'Goodboy with the Harborline session Stop retried webhooks posting a second credit open on its Overview, which states the goal, the cost and the agent time. Under Needs you, an agent asks whether to spread retries over the full interval or cap the jitter at 20 percent, with capping recommended. The sidebar lists two more running sessions. Beside the Overview, the diff of postCredit.ts shows the credit now keyed on the processor event id.';

export const HeroShot = () => (
  <MockStage className="heroShot" label="Goodboy, the app" isHero>
    <img
      className="heroShotImage"
      src={HERO_SOURCE.src}
      srcSet={HERO_SOURCE.srcSet}
      sizes={HERO_SOURCE.sizes}
      width={HERO_SOURCE.width}
      height={HERO_SOURCE.height}
      alt={ALT}
      decoding="async"
      fetchPriority="high"
      data-hero-shot=""
    />
  </MockStage>
);
