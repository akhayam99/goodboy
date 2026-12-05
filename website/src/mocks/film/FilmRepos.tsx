import { FILM_PROJECTS } from './FILM_PROJECTS';
import { FilmProjectFace } from './FilmProjectFace';

const IDLE = ['infra', 'mobile', 'notify', 'legacy'];

export const FilmRepos = () => (
  <>
    {IDLE.map((id) => {
      const project = FILM_PROJECTS[id];
      if (project === undefined) {
        return null;
      }
      return (
        <div key={id} className="fmRepo" data-repo={id}>
          <FilmProjectFace project={project} />
          <span className="fmProjectStack">{project.stack}</span>
        </div>
      );
    })}
  </>
);
