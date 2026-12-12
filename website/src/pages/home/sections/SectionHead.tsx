import './SectionHead.css';
import { ReadMore } from '../../../components/ReadMore';

type Props = {
  readonly headingId: string;
  readonly title: string;
  readonly rest?: string;
  readonly lead?: string;
  readonly href?: string;
  readonly about?: string;
};

export const SectionHead = ({ headingId, title, rest, lead, href, about }: Props) => (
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
    {href === undefined || about === undefined ? null : <ReadMore href={href} about={about} />}
  </div>
);
