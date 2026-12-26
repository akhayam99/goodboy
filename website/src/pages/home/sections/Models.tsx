import './Models.css';
import { SITE } from '../../../lib/site';
import { ModelsScene } from '../../../scenes/ModelsScene';
import { ModelsDownload } from './ModelsDownload';
import { SectionHead } from './SectionHead';

export const Models = () => (
  <section className="sec models" id="weight" aria-labelledby="weight-title">
    <div className="shell modelsShell">
      <div className="modelsHead">
        <SectionHead
          headingId="weight-title"
          title="The Lead weighs every step"
          rest="and sends it to the model that fits"
          lead="Hard design goes to heavy models and small edits to light ones, so your plan lasts longer."
          href={`${SITE.features}#providers`}
          about="models by weight"
          guide={{ label: 'How to control coding agent costs', href: SITE.guides.costs }}
        />
        <ModelsDownload />
      </div>
      <div className="cell">
        <ModelsScene />
      </div>
    </div>
  </section>
);
