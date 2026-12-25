import './SectionHead.css';
import { ReadMore } from '../../../components/ReadMore';
import type { SectionGuide } from './SectionGuide';

type Props = {
  readonly headingId: string;
  readonly title: string;
  readonly rest?: string;
  readonly lead?: string;
  readonly href?: string;
  readonly about?: string;
  readonly guide?: SectionGuide;
};

export const SectionHead = ({ headingId, title, rest, lead, href, about, guide }: Props) => (
  <div className="sectionHead">
    <h2 id={headingId} className="sectionTitle" data-reveal="">
      {title}
      {rest === undefined ? null : (
        <>
          {' '}
          <span>{rest}</span>
        </>
      )}
    </h2>
    {lead === undefined ? null : (
      <p className="homeLead" data-reveal="">
        {lead}
      </p>
    )}
    {href === undefined || about === undefined ? null : (
      <div className="sectionLinks">
        <ReadMore href={href} about={about} />
        {guide === undefined ? null : (
          <a className="sectionGuide" href={guide.href} data-reveal="">
            {guide.label}
          </a>
        )}
      </div>
    )}
  </div>
);
