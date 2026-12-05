import { GitBranch } from '../generated/icons';
import type { FilmProject } from './FilmProject';

type Props = {
  readonly project: FilmProject;
};

export const FilmProjectFace = ({ project }: Props) => (
  <div className="fmProjectFace">
    <span className="fmProjectGlyph">
      <project.Glyph size={16} />
    </span>
    <span className="fmProjectName">{project.name}</span>
    <span className="fmProjectStack">{project.stack}</span>
    <span className="fmProjectBranch">
      <GitBranch size={12} />
      main
    </span>
  </div>
);
