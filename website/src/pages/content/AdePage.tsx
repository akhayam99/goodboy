import type { Crumb } from '../../lib/Crumb';
import { AdeChoose } from './AdeChoose';
import { AdeCompare } from './AdeCompare';
import { AdeGuides } from './AdeGuides';
import { AdeJobs } from './AdeJobs';
import { AdeNames } from './AdeNames';
import { ADE_GUIDE } from './adeGuide';
import { ContentPage } from './ContentPage';
import { GuideCta } from './GuideCta';
import { GuideByline } from './GuideByline';
import { GuideFaq } from './GuideFaq';
import { ADE_TOC } from './ADE_TOC';

type Props = {
  readonly crumbs: readonly Crumb[];
};

export const AdePage = ({ crumbs }: Props) => (
  <ContentPage
    time="dawn"
    crumbs={crumbs}
    title={ADE_GUIDE.title}
    lead={ADE_GUIDE.definition}
    links={
      <>
        <p className="cpProduct">
          <a href="/">Goodboy, an ADE for your coding agents</a>, is free and runs on macOS and
          Linux.
        </p>
        <GuideByline published={ADE_GUIDE.published} updated={ADE_GUIDE.updated} />
      </>
    }
    toc={ADE_TOC}
  >
    <AdeNames />
    <AdeCompare />
    <AdeJobs />
    <AdeChoose />
    <AdeGuides />
    <GuideFaq faq={ADE_GUIDE.faq} />
    <GuideCta cta={ADE_GUIDE.cta} />
  </ContentPage>
);
