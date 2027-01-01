import { Shot } from '../../components/Shot';
import type { GuideSection } from './Guide';
import { GuideItems } from './GuideItems';
import { GuideLinks } from './GuideLinks';
import { GuideSteps } from './GuideSteps';
import { GuideTable } from './GuideTable';

type Props = {
  readonly section: GuideSection;
};

export const GuideSectionView = ({ section }: Props) => (
  <section className="guideSection" aria-labelledby={section.id}>
    <div className="prose">
      <h2 id={section.id}>{section.heading}</h2>
      {section.paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {section.figure === undefined ? null : (
        <Shot id={section.figure} sizes="(min-width: 760px) 720px, 92vw" />
      )}
      {section.table === undefined ? null : (
        <GuideTable table={section.table} labelledBy={section.id} />
      )}
      {section.steps === undefined ? null : <GuideSteps steps={section.steps} />}
      {section.items === undefined ? null : <GuideItems items={section.items} />}
      {section.links === undefined ? null : <GuideLinks links={section.links} />}
    </div>
  </section>
);
