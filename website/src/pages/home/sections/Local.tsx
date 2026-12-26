import './Local.css';
import { SITE } from '../../../lib/site';
import { SectionHead } from './SectionHead';

const KEPT = [
  { name: 'Your code', text: 'Each task works in its own copy of the repository' },
  { name: 'Your sessions', text: 'Every message, plan, decision and cost' },
  { name: 'Your keys', text: "They stay in your system's password store" },
];

const SENT = [
  { name: 'The agents you chose', text: 'They get your prompts, with your own sign in' },
  { name: 'Your code host and tools', text: 'They get your pushes and replies' },
];

export const Local = () => (
  <section className="local" id="local" aria-labelledby="local-title">
    <div className="shell localShell">
      <SectionHead
        headingId="local-title"
        title="Goodboy runs on your computer"
        rest="and has no server, no account and no telemetry"
        guide={{ label: 'How to run coding agents locally', href: SITE.guides.local }}
        href={`${SITE.features}#storage`}
        about="security and storage"
      />
      <div className="localMap" data-reveal="">
        <div className="localHome">
          <h3 className="localLabel">What stays on your computer</h3>
          <dl className="localRows">
            {KEPT.map((row) => (
              <div key={row.name}>
                <dt>{row.name}</dt>
                <dd>{row.text}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="localAway">
          <h3 className="localLabel">What goes out, and where</h3>
          <dl className="localRows">
            {SENT.map((row) => (
              <div key={row.name}>
                <dt>{row.name}</dt>
                <dd>{row.text}</dd>
              </div>
            ))}
          </dl>
          <a className="sectionGuide" href={`${SITE.security}#your-data`}>
            Every request the app can make
          </a>
        </div>
      </div>
    </div>
  </section>
);
