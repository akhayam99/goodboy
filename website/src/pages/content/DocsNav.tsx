import { SITE } from '../../lib/site';
import type { DocSummary } from './DocSummary';
import { groupDocs } from './groupDocs';

type Props = {
  readonly docs: readonly DocSummary[];
  readonly current: string;
};

export const DocsNav = ({ docs, current }: Props) => (
  <nav className="cpDocsNav" aria-label="All docs">
    {groupDocs({ docs }).map((group) => (
      <div key={group.id}>
        <p className="cpSideTitle">{group.title}</p>
        <ul>
          {group.docs.map((doc) => (
            <li key={doc.area}>
              <a href={SITE.doc(doc.area)} aria-current={doc.area === current ? 'page' : undefined}>
                {doc.title}
              </a>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </nav>
);
