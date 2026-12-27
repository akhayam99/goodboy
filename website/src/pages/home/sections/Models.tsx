import './Models.css';
import { SITE } from '../../../lib/site';
import { Landscape } from '../../../components/Landscape';
import { Shot } from '../../../components/Shot';
import { SectionCta } from './SectionCta';
import { SectionHead } from './SectionHead';

export const Models = () => (
  <section className="models scape" id="weight" aria-labelledby="weight-title">
    <Landscape time="morn" />
    <div className="shell modelsShell">
      <div className="modelsHead">
        <SectionHead
          headingId="weight-title"
          title="Control what every task costs"
          lead="The Lead weighs each step: hard design goes to heavy models and small edits to light ones."
          href={`${SITE.features}#providers`}
          about="models by weight"
          guide={{ label: 'How to control coding agent costs', href: SITE.guides.costs }}
        />
        <SectionCta location="models" note="Sign in with your own plans." />
      </div>
      <div className="modelsShot" data-reveal="">
        <Shot id="models" sizes="(min-width: 1280px) 760px, 92vw" />
      </div>
    </div>
  </section>
);
