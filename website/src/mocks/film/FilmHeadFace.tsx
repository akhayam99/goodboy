import { Check, GitBranch } from '../generated/icons';
import { FILM_PROJECTS } from './FILM_PROJECTS';
import type { FilmPr } from './FilmPr';

type Props = {
  readonly pr: FilmPr;
};

export const FilmHeadFace = ({ pr }: Props) => {
  const project = FILM_PROJECTS[pr.lane];
  return (
    <div className="fmHeadFace">
      <span className="fmHeadTop">
        {project === undefined ? null : (
          <span className="fmHeadGlyph">
            <project.Glyph size={14} />
          </span>
        )}
        <span className="fmHeadName">{pr.repo}</span>
      </span>
      <span className="fmHeadBranch">
        <GitBranch size={12} />
        {pr.branch}
      </span>
      <span className="fmHeadOk">
        <Check size={10} />
      </span>
    </div>
  );
};
