import type { Crumb } from '../../lib/Crumb';
import type { Guide } from './Guide';
import { ContentPage } from './ContentPage';
import { GuideCta } from './GuideCta';
import { GuideByline } from './GuideByline';
import { GuideFaq } from './GuideFaq';
import { GuideRelated } from './GuideRelated';
import { GuideSectionView } from './GuideSectionView';
import { tocOfGuide } from './tocOfGuide';

type Props = {
  readonly guide: Guide;
  readonly crumbs: readonly Crumb[];
};

export const GuidePage = ({ guide, crumbs }: Props) => (
  <ContentPage
    crumbs={crumbs}
    title={guide.title}
    lead={guide.definition}
    links={<GuideByline published={guide.published} updated={guide.updated} />}
    toc={tocOfGuide({ guide })}
    time="gold"
  >
    {guide.sections.map((section) => (
      <GuideSectionView key={section.id} section={section} />
    ))}
    {guide.faq === undefined ? null : <GuideFaq faq={guide.faq} />}
    <GuideRelated related={guide.related} />
    <GuideCta cta={guide.cta} />
  </ContentPage>
);
