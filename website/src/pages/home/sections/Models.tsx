import './Models.css';
import { Capture } from '../../../components/Capture';
import type { CaptureImage } from '../../../lib/CaptureImage';
import { SITE } from '../../../lib/site';
import { ModelsDownload } from './ModelsDownload';
import { SectionHead } from './SectionHead';

const MODELS_CAPTURE = {
  name: 'app-models',
  width: 2160,
  height: 1328,
  alt: 'Models by weight: heavy, standard and light columns with the Claude, Codex, Cursor and Gemini models that are on',
  crop: { x: 0, y: 0, w: 312, h: 390, bw: 960 },
  phone: { name: 'app-models-phone', width: 702, height: 878 },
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
      <Capture capture={MODELS_CAPTURE} maxPx={1120} />
      <ModelsDownload />
    </div>
  </section>
);
