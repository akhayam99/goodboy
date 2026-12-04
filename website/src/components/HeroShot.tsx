import './HeroShot.css';
import { HERO_SOURCE } from '../lib/HERO_SOURCE';
import { MockStage } from '../mocks/MockStage';

const ALT =
  'Goodboy with the Harborline session Stop retried webhooks posting a second credit open on its Overview. The Projects card lists payments-api, where pull request 318 is ready to merge and overlaps HBL-415 while a load test branch runs, and notify-relay, where pull request 57 is in review. The Activity list shows runs on Codex, Claude and Cursor models. Beside it, the diff of postCredit.ts keys every credit on the processor event id.';

export const HeroShot = () => (
  <MockStage className="heroShot" label="Goodboy, the app" isHero>
    {HERO_SOURCE.themes.map(({ theme, src, srcSet }) => (
      <img
        key={theme}
        className={`heroShotImage heroShot-${theme}`}
        src={src}
        srcSet={srcSet}
        sizes={HERO_SOURCE.sizes}
        width={HERO_SOURCE.width}
        height={HERO_SOURCE.height}
        alt={ALT}
        decoding="async"
        loading="lazy"
        fetchPriority="high"
        data-hero-shot=""
      />
    ))}
  </MockStage>
);
