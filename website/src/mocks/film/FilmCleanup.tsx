import './FilmCleanup.css';
import { BrandMark } from '../../components/BrandIcons';
import { Check, Database } from '../generated/icons';
import { FILM_PRS } from './FILM_PRS';
import type { FilmVars } from './FilmVars';

const PRESS: FilmVars = { '--press': 'var(--pressClean)' };

export const FilmCleanup = () => (
  <div className="fmClean">
    <span className="fmCleanHead">
      <Database size={18} />
      <span className="fmCleanTitle">Worktrees</span>
      <span className="fmLeadTask" data-brand="linear">
        <BrandMark brand="linear" size={12} />
        HBL-412
      </span>
    </span>
    <ul className="fmCleanList">
      {FILM_PRS.map((pr) => (
        <li key={pr.lane} className="fmCleanSlot" data-lane={pr.lane} />
      ))}
    </ul>
    <span className="fmCleanFoot">
      <span className="fmCleanSaved">
        <span className="fmCleanFreed">1.4 GB</span>
        freed on this Mac
      </span>
      <span className="fmPrimary fmCleanDelete fmPress" data-film-click="pressClean" style={PRESS}>
        <span className="fmCleanIdle">Delete worktrees</span>
        <span className="fmCleanGone">
          <Check size={14} />
          Deleted
        </span>
      </span>
    </span>
  </div>
);
