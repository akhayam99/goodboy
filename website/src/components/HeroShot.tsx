import './HeroShot.css';
import { HERO_SOURCE } from '../lib/HERO_SOURCE';
import { MockStage } from '../mocks/MockStage';

const ALT =
  'Goodboy with the Harborline session HBL-412, Stop retried webhooks posting a second credit, open on its chat with the Lead. The user asks to key credits on the processor event id, add replay tests and get a review. An agents card shows three agents: the Tester on Claude Haiku 5.5 is done, the Implementer on Claude Sonnet 5.5 and the Reviewer on Codex are still running. The Lead replies that 5 of 6 replay tests pass and it pushes once the Reviewer signs off. Beside the chat, the diff of postCredit.ts shows the credit now keyed on the processor event id.';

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
