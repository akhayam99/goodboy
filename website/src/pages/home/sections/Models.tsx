import './Models.css';
import { SITE } from '../../../lib/site';
import { Shot } from '../../../components/Shot';
import { ModelsDownload } from './ModelsDownload';
import { SectionHead } from './SectionHead';

export const Models = () => (
  <section className="models" id="weight" aria-labelledby="weight-title">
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
      <div className="modelsShot" data-reveal="">
        <Shot id="models" sizes="(min-width: 1280px) 760px, 92vw" />
      </div>
    </div>
  </section>
);
