import './Beat.css';
import { Capture } from '../../../components/Capture';
import { SectionHead } from './SectionHead';
import type { TourBeat } from './TourBeat';

type Props = {
  readonly beat: TourBeat;
};

export const Beat = ({ beat }: Props) => (
  <section className="beat" id={beat.id} aria-labelledby={`${beat.id}-title`}>
    <div className="shell beatShell">
      <SectionHead
        headingId={`${beat.id}-title`}
        title={beat.title}
        rest={beat.rest}
        lead={beat.lead}
        href={beat.href}
        about={beat.about}
      />
      <Capture capture={beat.capture} />
    </div>
  </section>
);
