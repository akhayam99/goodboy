import './Story.css';
import { SITE } from '../../../lib/site';
import { PlanScene } from '../../../scenes/PlanScene';
import { ReviewScene } from '../../../scenes/ReviewScene';
import { TasksScene } from '../../../scenes/TasksScene';
import { TeamScene } from '../../../scenes/TeamScene';
import { Chapter } from './Chapter';
import { SectionHead } from './SectionHead';
import { TEAM_ROLES } from './TEAM_ROLES';

const FEATURES = SITE.features;

export const Story = () => (
  <section className="sec story" id="tour" aria-labelledby="tour-title">
    <div className="shell">
      <div className="storyHead">
        <SectionHead
          headingId="tour-title"
          title="Follow one task"
          rest="from the issue to the merge"
        />
      </div>
      <Chapter
        id="start"
        title="Start from the work you already have"
        text="Issues, errors and messages from your tools are in one list. Press Start, and the goal is already written."
        href={`${FEATURES}#tools`}
        about="tasks"
      >
        <TasksScene />
      </Chapter>
      <Chapter
        id="plan"
        title="The Lead reads your code and brings you a plan"
        text="Approve it, or ask for a change in your own words. No agent writes code before that."
        href={`${FEATURES}#workflows`}
        about="plans"
        guide={{ label: 'What a coding agent orchestrator does', href: SITE.guides.orchestrator }}
        layout="start"
      >
        <PlanScene />
      </Chapter>
      <Chapter
        id="team"
        title="A team of agents builds it on one branch"
        text="Up to four agents work at the same time, with the same notes. If a provider reaches its limit, the next one goes on from there."
        href={`${FEATURES}#agents`}
        about="the Lead and its agents"
        guide={{ label: 'How to run coding agents in parallel', href: SITE.guides.parallel }}
        layout="full"
      >
        <TeamScene />
      </Chapter>
      <ul className="roles" aria-label="The ten agents and what each may change">
        {TEAM_ROLES.map((role) => (
          <li key={role.name} className="role" data-reveal="">
            <b>{role.name}</b>
            <span>{role.job}</span>
            <span className="roleChange">{role.change}</span>
          </li>
        ))}
      </ul>
      <Chapter
        id="review"
        title="You review the change and merge it"
        text="Comment on a line, and an agent prepares the fix right under it. Nothing goes online until you say so."
        href={`${FEATURES}#review`}
        about="review"
        guide={{ label: 'Fixing pull request review comments with AI', href: SITE.guides.review }}
      >
        <ReviewScene />
      </Chapter>
    </div>
  </section>
);
