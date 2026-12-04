import './HeroShot.css';
import {
  HERO_HEIGHT,
  HERO_SIZES,
  HERO_THEMES,
  HERO_WIDTH,
  heroSrc,
  heroSrcSet,
} from '../lib/heroSource';
import { MockStage } from '../mocks/MockStage';

const ALT =
  'Goodboy with the Harborline session Stop retried webhooks posting a second credit open on its Overview. The Projects card lists payments-api, where pull request 318 is ready to merge and overlaps HBL-415 while a load test branch runs, and notify-relay, where pull request 57 is in review. The Activity list shows runs on Codex, Claude and Cursor models. Beside it, the diff of postCredit.ts keys every credit on the processor event id.';

export const HeroShot = () => (
  <MockStage className="heroShot" label="Goodboy, the app" isHero>
    {HERO_THEMES.map((theme) => (
      <img
        key={theme}
        className={`heroShotImage heroShot-${theme}`}
        src={heroSrc({ theme })}
        srcSet={heroSrcSet({ theme })}
        sizes={HERO_SIZES}
        width={HERO_WIDTH}
        height={HERO_HEIGHT}
        alt={ALT}
        decoding="async"
        loading="lazy"
        fetchPriority="high"
        data-hero-shot=""
      />
    ))}
  </MockStage>
);
