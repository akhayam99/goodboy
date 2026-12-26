import './Chapter.css';
import { Landscape } from '../../../components/Landscape';
import { ReadMore } from '../../../components/ReadMore';
import { Shot } from '../../../components/Shot';
import type { DayTime } from '../../../pictures/DayTime';
import type { ShotId } from '../../../pictures/SHOTS';
import type { SectionGuide } from './SectionGuide';

type Props = {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly href: string;
  readonly about: string;
  readonly guide?: SectionGuide;
  readonly time: DayTime;
  readonly shot: ShotId;
};

export const Chapter = ({ id, title, text, href, about, guide, time, shot }: Props) => (
  <article className="chapter scape" id={id} aria-labelledby={`${id}-title`}>
    <Landscape time={time} />
    <div className="chapterHead">
      <h3 id={`${id}-title`} className="chapterName">
        {title}
      </h3>
      <div className="chapterText">
        <p>{text}</p>
        <div className="sectionLinks">
          <ReadMore href={href} about={about} />
          {guide === undefined ? null : (
            <a className="sectionGuide" href={guide.href}>
              {guide.label}
            </a>
          )}
        </div>
      </div>
    </div>
    <div className="chapterStage">
      <Shot id={shot} sizes="(min-width: 1100px) 1000px, 92vw" />
    </div>
  </article>
);
