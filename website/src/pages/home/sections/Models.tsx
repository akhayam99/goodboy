import './Models.css';
import { Capture } from '../../../components/Capture';
import type { CaptureImage } from '../../../lib/CaptureImage';
import { SITE } from '../../../lib/site';
import { ModelsDownload } from './ModelsDownload';
import { SectionHead } from './SectionHead';

const MODELS_CAPTURE = {
  name: 'app-models',
  width: 2452,
  height: 1440,
  alt: 'Models by weight: heavy, standard and light columns with the Claude, Codex, Cursor and Gemini models that are on',
  crop: { x: 50, y: 0, w: 350, h: 420, bw: 1090 },
} as const satisfies CaptureImage;

export const Models = () => (
  <section className="models" id="weight" aria-labelledby="weight-title">
    <div className="shell modelsShell">
      <SectionHead
        headingId="weight-title"
        title="The Lead weighs every step"
        rest="and sends it to the model that fits"
        lead="Hard design goes to heavy models and small edits to light ones, so your plan lasts longer."
        href={`${SITE.features}#providers`}
        about="models by weight"
        guide={{ label: 'How to control coding agent costs', href: SITE.guides.costs }}
      />
      <Capture capture={MODELS_CAPTURE} maxPx={1090} />
      <ModelsDownload />
    </div>
  </section>
);
