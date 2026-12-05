import './FilmPrs.css';
import { FILM_PROJECTS } from './FILM_PROJECTS';
import { FILM_PRS } from './FILM_PRS';
import { FilmHeadFace } from './FilmHeadFace';
import { FilmPrFace } from './FilmPrFace';
import { FilmProjectFace } from './FilmProjectFace';

export const FilmPrs = () => (
  <>
    {FILM_PRS.map((pr) => {
      const project = FILM_PROJECTS[pr.lane];
      return (
        <div key={pr.lane} className="fmShape fmPr" data-lane={pr.lane}>
          {project === undefined ? null : <FilmProjectFace project={project} />}
          <FilmHeadFace pr={pr} />
          <FilmPrFace pr={pr} />
        </div>
      );
    })}
  </>
);
