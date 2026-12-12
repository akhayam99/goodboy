import './HeroShot.css';
import { HERO_SOURCE } from '../lib/HERO_SOURCE';
import { MockStage } from '../mocks/MockStage';

const ALT =
  'Goodboy with two Harborline sessions open side by side. On the left, HBL-415, Speed up the payout export for large merchants, is open on its chat with the Lead. The user asks to speed up the payout export with a test and a review. The agents card reads 3 agents, 3 of 3 done: the Tester on Claude Haiku 5.5 timed the export at 94 s, the Implementer on Claude Sonnet 5.5 streamed the rows so the test runs in 6 s, and the Reviewer on Codex GPT-5.5 asked for no changes. The Lead replies that the export is ready to push. On the right, the session Stop retried webhooks posting a second credit is open on its Overview with its goal, ticket HBL-412, $3.47 spent, 5h 48m of agent time and its projects payments-api and notify-relay with their pull requests.';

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
