import './AdeIntro.css';
import './SectionHead.css';
import { SITE } from '../../../lib/site';

export const AdeIntro = () => (
  <section className="sec adeIntro" id="ade" aria-labelledby="ade-title">
    <div className="shell adeIntroShell">
      <h2 id="ade-title" className="sectionTitle" data-reveal="">
        You write code in an editor <span>and direct agents in an ADE</span>
      </h2>
      <div className="adeIntroText">
        <p className="homeLead" data-reveal="">
          An agentic development environment runs several coding agents at once, with a separate
          copy of the code for each task. You review their work before it merges.
        </p>
        <p className="homeLead" data-reveal="">
          An editor is enough while you write the code yourself. You need an ADE once several agents
          work in parallel and you have to keep track of them.
        </p>
        <a className="sectionGuide" href={SITE.ade} data-reveal="">
          What an agentic development environment is
        </a>
      </div>
    </div>
  </section>
);
