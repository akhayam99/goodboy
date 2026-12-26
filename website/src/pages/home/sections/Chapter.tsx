import './Chapter.css';
import type { ReactNode } from 'react';
import { ReadMore } from '../../../components/ReadMore';
import type { SectionGuide } from './SectionGuide';

type Props = {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly href: string;
  readonly about: string;
  readonly guide?: SectionGuide;
  readonly layout?: 'start' | 'end' | 'full';
  readonly children: ReactNode;
};

export const Chapter = ({
  id,
  title,
  text,
  href,
  about,
  guide,
  layout = 'end',
  children,
}: Props) => (
  <article className="chapter" id={id} data-layout={layout} aria-labelledby={`${id}-title`}>
    <div className="chapterHead">
      <h3 id={`${id}-title`} className="chapterName" data-reveal="">
        {title}
      </h3>
      <p className="homeLead" data-reveal="">
        {text}
      </p>
      <div className="sectionLinks">
        <ReadMore href={href} about={about} />
        {guide === undefined ? null : (
          <a className="sectionGuide" href={guide.href} data-reveal="">
            {guide.label}
          </a>
        )}
      </div>
    </div>
    <div className="cell">{children}</div>
  </article>
);
