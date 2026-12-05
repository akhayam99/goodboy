import { BrandMark } from '../../components/BrandIcons';
import { Contrast, Star } from '../generated/icons';
import { FilmCursor } from './FilmCursor';

const STEPS = [
  'Return refund_status from GET /orders/:id',
  'Show a status badge on the order page',
  'Cover both with tests',
];

export const FilmDrawerFace = () => (
  <div className="fmDrawerFace">
    <span className="fmDrawerRef" data-brand="linear">
      <BrandMark brand="linear" size={15} />
      HBL-412
      <Star size={13} className="fmStar" />
    </span>
    <span className="fmPrimary fmStart">
      Start session
      <FilmCursor className="fmCursorStart" />
    </span>
    <p className="fmDrawerTitle">Show refund status on orders</p>
    <dl className="fmFields">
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
    <div className="fmDrawerDesc">
      <p className="fmDrawerLabel">Description</p>
      <p>Customers can’t tell when a refund is on its way</p>
      <ul className="fmSteps">
        {STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ul>
    </div>
    <div className="fmDrawerTalk">
      <p className="fmDrawerLabel">Conversation</p>
      <span className="fmCommentHead">
        <span className="fmAvatar">C</span>
        <span className="fmAuthor">Cascadia Dev</span>
        <span className="fmAge">51m ago</span>
      </span>
      <p>Support asked about this twice today. The API already knows the state</p>
    </div>
  </div>
);
