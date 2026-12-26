import './Story.css';
import { useStackedCards } from '../../../hooks/useStackedCards';
import { SITE } from '../../../lib/site';
import { Chapter } from './Chapter';
import { Roles } from './Roles';
import { SectionCta } from './SectionCta';
import { SectionHead } from './SectionHead';

const FEATURES = SITE.features;

export const Story = () => {
  const cardsRef = useStackedCards();

  return (
    <section className="story" id="tour" aria-labelledby="tour-title">
      <div className="shell storyHead">
        <SectionHead
          headingId="tour-title"
          title="How agents take one task"
          rest="from the issue to the merge"
        />
      </div>
      <div className="chapters" ref={cardsRef}>
        <Chapter
          id="start"
          title="Start from the work you already have"
          text="Issues, errors and messages from your tools are in one list. Press Start, and the goal is already written."
          href={`${FEATURES}#tools`}
          about="tasks"
          time="morn"
          shot="start"
        />
        <Chapter
          id="plan"
          title="The Lead reads your code and brings you a plan"
          text="The Lead is the agent in charge of your task. Approve its plan, or ask for a change in your own words. No agent writes code before that."
          href={`${FEATURES}#workflows`}
          about="plans"
          guide={{ label: 'What a coding agent orchestrator does', href: SITE.guides.orchestrator }}
          time="noon"
          shot="plan"
        />
        <Chapter
          id="team"
          title="A team of agents builds it on one branch"
          text="Up to four agents work at the same time, with the same notes. If a provider reaches its limit, the next one goes on from there."
          href={`${FEATURES}#agents`}
          about="the Lead and its agents"
          guide={{ label: 'How to run coding agents in parallel', href: SITE.guides.parallel }}
          time="gold"
          shot="run"
        />
        <Chapter
          id="review"
          title="You review the change and merge it"
          text="Comment on a line, and an agent prepares the fix right under it. Nothing merges until you say so."
          href={`${FEATURES}#review`}
          about="review"
          guide={{ label: 'Fixing pull request review comments with AI', href: SITE.guides.review }}
          time="dusk"
          shot="fix"
        />
      </div>
      <div className="shell storyCta">
        <SectionCta location="review" note="Run your next task with it." />
      </div>
      <Roles />
    </section>
  );
};
