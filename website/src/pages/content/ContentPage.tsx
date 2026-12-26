import './SubPage.css';
import './ContentPage.css';
import type { ReactNode } from 'react';
import { Landscape } from '../../components/Landscape';
import { Statement } from '../../components/Statement';
import type { Crumb } from '../../lib/Crumb';
import type { DayTime } from '../../pictures/DayTime';
import { Breadcrumbs } from './Breadcrumbs';
import { splitLead } from './splitLead';
import { Toc } from './Toc';
import type { TocItem } from './TocItem';

const MIN_TOC_ITEMS = 3;

type Props = {
  readonly crumbs: readonly Crumb[];
  readonly title: string;
  readonly lead?: ReactNode;
  readonly links?: ReactNode;
  readonly sideNav?: ReactNode;
  readonly toc?: readonly TocItem[];
  readonly isWide?: boolean;
  readonly time?: DayTime;
  readonly children?: ReactNode;
};

export const ContentPage = ({
  crumbs,
  title,
  lead,
  links,
  sideNav,
  toc = [],
  isWide = false,
  time = 'noon',
  children,
}: Props) => {
  const parts = typeof lead === 'string' ? splitLead({ text: lead }) : null;
  const hasToc = toc.length >= MIN_TOC_ITEMS;

  return (
    <main id="main" className="contentPage underSky">
      <Landscape time={time} kind="band" isPriority />
      <div
        className="shell cpLayout"
        data-nav={sideNav === undefined ? undefined : ''}
        data-wide={isWide ? '' : undefined}
      >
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
        {sideNav === undefined ? null : <aside className="cpSide cpSideStart">{sideNav}</aside>}
        {hasToc ? (
          <aside className="cpSide cpSideEnd">
            <Toc items={toc} />
          </aside>
        ) : null}
      </div>
    </main>
  );
};
