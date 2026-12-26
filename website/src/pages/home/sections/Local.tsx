import './Local.css';
import { SITE } from '../../../lib/site';
import { SectionHead } from './SectionHead';

const FACTS = [
  {
    name: 'Your code',
    text: 'Agents write in a separate folder, so what you have open stays as it is.',
  },
  { name: 'Your sessions', text: 'Every message, plan, decision and cost is saved on your disk.' },
  { name: 'Your keys', text: "They stay in your system's password store." },
  {
    name: 'What goes out',
    text: 'Prompts go to the agents you chose, and pushes to your code host.',
  },
];

export const Local = () => (
  <section className="sec local" id="local" aria-labelledby="local-title">
    <div className="shell">
      <div className="storyHead">
        <SectionHead
          headingId="local-title"
          title="Goodboy runs on your computer"
          rest="and has no server, no account and no telemetry"
          href={`${SITE.features}#storage`}
          about="security and storage"
          guide={{ label: 'How to run coding agents locally', href: SITE.guides.local }}
        />
      </div>
      <dl className="localFacts">
        {FACTS.map((fact) => (
          <div key={fact.name} data-reveal="">
            <dt>{fact.name}</dt>
            <dd>{fact.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  </section>
);
