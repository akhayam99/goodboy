import './HeroShot.css';
import { HERO_SOURCE } from '../lib/HERO_SOURCE';
import { MockStage } from '../mocks/MockStage';

const ALT =
  'Goodboy with the Harborline session Stop retried webhooks posting a second credit open on its Overview. Projects lists notify-relay, where pull request 61 asks you a question and pull request 57 is in review, and payments-api, where pull request 318 is ready to merge while a load test runs. Activity shows agents on Sonnet 5.5, GPT-6.2 Sol and Kimi K3. Beside it, the built-in browser shows the Harborline checkout with the Pay button picked and the request Show the pending refund badge next to the total ready to send to a new Lead, above a terminal running the dev server.';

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
