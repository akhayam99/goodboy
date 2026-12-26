import './Team.css';
import { SITE } from '../../../lib/site';
import { SectionHead } from './SectionHead';
import { TEAM_GROUPS } from './TEAM_GROUPS';

export const Team = () => (
  <section className="team" id="team" aria-labelledby="team-title">
    <div className="shell teamShell">
      <SectionHead
        headingId="team-title"
        title="Every agent has one job"
        rest="and only the permissions that job needs"
        lead="Up to four agents work at the same time. They can't push or merge: Goodboy does that itself, after its checks."
        href={`${SITE.features}#agents`}
        about="the Lead and its agents"
        guide={{ label: 'How to run coding agents in parallel', href: SITE.guides.parallel }}
      />
      <div className="teamGroups">
        {TEAM_GROUPS.map((group) => (
          <div key={group.title} className="teamGroup" data-reveal="">
            <h3 className="teamGroupTitle">{group.title}</h3>
            <dl className="teamList">
              {group.agents.map((agent) => (
                <div key={agent.name} className="teamAgent">
                  <dt>{agent.name}</dt>
                  <dd>{agent.job}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </div>
  </section>
);
