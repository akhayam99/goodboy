import './FilmPrs.css';
import { Check } from '../generated/icons';
import { FILM_PROJECTS } from './FILM_PROJECTS';
import { FILM_PRS } from './FILM_PRS';
import { FilmPrFace } from './FilmPrFace';
import { FilmProjectFace } from './FilmProjectFace';

const SIZES: Readonly<Record<string, string>> = { web: '860 MB', pay: '540 MB' };

export const FilmPrs = () => (
  <>
    {FILM_PRS.map((pr) => {
      const project = FILM_PROJECTS[pr.lane];
      if (project === undefined) {
        return null;
      }
      return (
        <div key={pr.lane} className="fmShape fmPr" data-lane={pr.lane}>
          <FilmPrFace pr={pr} project={project} />
          <span className="fmPrStack">{pr.stack}</span>
          <span className="fmPrTree">Worktree</span>
          <span className="fmPrSize">{SIZES[pr.lane]}</span>
          <span className="fmPrDone">
            <Check size={12} />
            Removed
          </span>
          <FilmProjectFace project={project} pr={pr} />
        </div>
      );
    })}
  </>
);
