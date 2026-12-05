import './FilmCleanup.css';
import { BrandMark } from '../../components/BrandIcons';
import { Check, Database, GitMerge } from '../generated/icons';
import { FILM_PRS } from './FILM_PRS';
import { FilmCursor } from './FilmCursor';

const SIZES: Readonly<Record<string, string>> = { web: '860 MB', pay: '540 MB' };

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
        <li key={pr.lane} className="fmCleanRow" data-lane={pr.lane}>
          <span className="fmDot" />
          <span className="fmHeadName">{pr.repo}</span>
          <span className="fmCleanMerged">
            <GitMerge size={13} />
            {pr.number}
          </span>
          <span className="fmCleanSize">{SIZES[pr.lane]}</span>
          <span className="fmCleanDone">
            <Check size={12} />
            Removed
          </span>
        </li>
      ))}
    </ul>
    <span className="fmCleanFoot">
      <span className="fmCleanSaved">
        <span className="fmCleanFreed">1.4 GB</span>
        freed on this Mac
      </span>
      <span className="fmPrimary fmCleanDelete">
        <span className="fmCleanIdle">Delete worktrees</span>
        <span className="fmCleanGone">
          <Check size={14} />
          Deleted
        </span>
        <FilmCursor className="fmCursorClean" />
      </span>
    </span>
  </div>
);
