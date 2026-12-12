import './SubPage.css';
import './ContentPage.css';
import type { ReactNode } from 'react';
import { Statement } from '../../components/Statement';
import type { Crumb } from '../../lib/Crumb';
import { Breadcrumbs } from './Breadcrumbs';
import { splitLead } from './splitLead';

type Props = {
  readonly crumbs: readonly Crumb[];
  readonly title: string;
  readonly lead?: ReactNode;
  readonly links?: ReactNode;
  readonly children?: ReactNode;
};

export const ContentPage = ({ crumbs, title, lead, links, children }: Props) => {
  const parts = typeof lead === 'string' ? splitLead({ text: lead }) : null;

  return (
    <main id="main" className="contentPage">
      <div className="shell">
        <div className="cpPage">
          <div className="cpHead">
            {crumbs.length > 1 ? <Breadcrumbs crumbs={crumbs} /> : null}
            <Statement
              headingId="page-title"
              heading={title}
              lead={parts === null ? lead : parts.lead}
              level={1}
            >
              {parts === null || parts.more === '' ? null : <p className="cpMore">{parts.more}</p>}
              {links === undefined ? null : <div className="ctaRow cpLinks">{links}</div>}
            </Statement>
          </div>
          {children}
        </div>
      </div>
    </main>
  );
};
