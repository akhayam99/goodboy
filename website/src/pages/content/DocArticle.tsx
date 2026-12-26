import { SITE } from '../../lib/site';
import type { Crumb } from '../../lib/Crumb';
import { ContentPage } from './ContentPage';
import { DocsNav } from './DocsNav';
import type { DocSummary } from './DocSummary';
import { Pager, type PagerLink } from './Pager';
import { Prose } from './Prose';
import { tocOfHtml } from './tocOfHtml';

type Props = {
  readonly crumbs: readonly Crumb[];
  readonly doc: DocSummary;
  readonly docs: readonly DocSummary[];
  readonly bodyHtml: string;
  readonly clusterId: string | null;
  readonly previous: DocSummary | null;
  readonly next: DocSummary | null;
};

const pagerLink = (label: string, doc: DocSummary | null): readonly PagerLink[] =>
  doc === null ? [] : [{ label, title: doc.title, href: SITE.doc(doc.area) }];

export const DocArticle = ({ crumbs, doc, docs, bodyHtml, clusterId, previous, next }: Props) => (
  <ContentPage
    time="dusk"
    crumbs={crumbs}
    title={doc.title}
    lead={doc.intro === '' ? undefined : doc.intro}
    links={
      <>
        {clusterId === null ? null : (
          <a className="refLink" href={`${SITE.features}#${clusterId}`}>
            See it on the features page
          </a>
        )}
        <a className="refLink" href={SITE.featureDoc(doc.area)}>
          View on GitHub
        </a>
      </>
    }
    sideNav={<DocsNav docs={docs} current={doc.area} />}
    toc={tocOfHtml({ html: bodyHtml })}
  >
    <Prose html={bodyHtml} />
    <Pager
      label="More guides"
      links={[...pagerLink('Previous', previous), ...pagerLink('Next', next)]}
    />
  </ContentPage>
);
