import './TwoWays.css';
import { Chapter } from '../../../components/Chapter';
import { TwoWaysBars } from '../../../mocks/TwoWaysBars';

export const TwoWays = () => (
  <Chapter
    id="two-ways"
    tone="band"
    head={{
      eyebrow: 'Cost',
      heading: 'The same task for a third of the bill',
      lead: (
        <span className="twoWaysLead">
          <span>
            Stay in one long session and every turn rereads the whole history, even after you switch
            to a lighter model.
          </span>
          <span>
            Goodboy starts a fresh, harnessed agent for each step, and each role reads only what it
            needs.
          </span>
        </span>
      ),
    }}
  >
    <div className="twoWaysBody" data-reveal="">
      <TwoWaysBars />
      <p className="twoWaysFoot">
        <a
          className="textLink"
          href="/features#providers"
          data-see-more=""
          aria-label="See more about cost"
        >
          See more
        </a>
      </p>
    </div>
  </Chapter>
);
