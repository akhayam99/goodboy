import './Tour.css';
import { Beat } from './Beat';
import { TOUR_BEATS } from './TOUR_BEATS';

export const Tour = () => (
  <div className="tour" id="tour">
    {TOUR_BEATS.map((beat) => (
      <Beat key={beat.id} beat={beat} />
    ))}
  </div>
);
