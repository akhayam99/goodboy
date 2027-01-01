import { SITE } from '../../lib/site';
import type { Crumb } from '../../lib/Crumb';
import { ContentPage } from './ContentPage';
import type { DocSummary } from './DocSummary';
import { groupDocs } from './groupDocs';
import { IndexGroup } from './IndexGroup';

type Props = {
  readonly crumbs: readonly Crumb[];
  readonly docs: readonly DocSummary[];
};

export const DocsIndex = ({ crumbs, docs }: Props) => (
  <ContentPage
    time="dusk"
    crumbs={crumbs}
    title="Feature guide"
    lead="Each page explains how one part of Goodboy works."
    links={
      <>
        <a className="refLink" href={SITE.doc('setup')}>
          Start with the setup
        </a>
        <a className="refLink" href={SITE.features}>
          All features
        </a>
        <a className="refLink" href={SITE.featureGuide}>
          Docs on GitHub
        </a>
      </>
    }
    isWide
  >
    <div className="ixGroups">
      {groupDocs({ docs }).map((group) => (
        <IndexGroup
          key={group.id}
          id={group.id}
          title={group.title}
          items={group.docs.map((doc) => ({
            href: SITE.doc(doc.area),
            title: doc.title,
            text: doc.intro,
          }))}
        />
      ))}
    </div>
  </ContentPage>
);
