import { BrandMark } from '../../components/BrandIcons';
import { Contrast, Star } from '../generated/icons';
import type { FilmVars } from './FilmVars';

const STEPS = [
  'Return refund_status from GET /orders/:id',
  'Show a status badge on the order page',
  'Cover both with tests',
];

const PRESS: FilmVars = { '--press': 'var(--pressStart)' };

export const FilmDrawerFace = () => (
  <div className="fmDrawerFace">
    <span className="fmDrawerHead">
      <span className="fmTicket" data-brand="linear">
        <BrandMark brand="linear" size={13} />
        HBL-412
      </span>
      <Star size={13} className="fmStar fmDrawerFade" />
    </span>
    <span
      className="fmPrimary fmStart fmPress fmDrawerFade"
      data-film-click="pressStart"
      style={PRESS}
    >
      Start session
    </span>
    <p className="fmTicketTitle">Show refund status on orders</p>
    <dl className="fmFields fmDrawerFade">
      <dt>Status</dt>
      <dd>
        <Contrast size={13} className="fmTaskState" />
        In progress
      </dd>
      <dt>Priority</dt>
      <dd>
        <span className="fmPrio" />
        High
      </dd>
      <dt>Project</dt>
      <dd>Harborline</dd>
    </dl>
    <div className="fmDrawerDesc fmDrawerFade">
      <p className="fmDrawerLabel">Description</p>
      <p>Customers can’t tell when a refund is on its way</p>
      <ul className="fmSteps">
        {STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ul>
    </div>
  </div>
);
