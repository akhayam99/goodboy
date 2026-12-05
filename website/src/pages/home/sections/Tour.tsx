import './Tour.css';
import { Chapter } from '../../../components/Chapter';
import { TourFlow } from '../../../mocks/TourFlow';

export const Tour = () => (
  <Chapter id="tour" head={{ heading: 'Issue in, pull request out' }}>
    <div className="tourWrap" data-reveal="">
      <TourFlow />
      <p className="tourMore">
        <a
          className="textLink"
          href="/features#workflows"
          data-see-more=""
          aria-label="See more about tasks and workflows"
        >
          See more
        </a>
      </p>
    </div>
  </Chapter>
);
