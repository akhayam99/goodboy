import { Check, GitBranch, GitMerge } from '../generated/icons';
import type { FilmPr } from './FilmPr';
import type { FilmProject } from './FilmProject';

type Props = {
  readonly project: FilmProject;
  readonly pr?: FilmPr;
  readonly className?: string;
};

export const FilmProjectFace = ({ project, pr, className }: Props) => (
  <span className={className === undefined ? 'fmChip' : `fmChip ${className}`}>
    <span className="fmChipTile">
      <project.Glyph size={16} />
    </span>
    <span className="fmChipName">
      {project.name}
      {pr === undefined ? null : (
        <span className="fmChipOk">
          <Check size={10} />
        </span>
      )}
    </span>
    <span className="fmChipBranch">
      <GitBranch size={12} />
      <span className="fmChipRef">
        <span className="fmChipMain">main</span>
        {pr === undefined ? null : <span className="fmChipNew">{pr.branch}</span>}
      </span>
    </span>
    {pr === undefined ? null : (
      <span className="fmChipNum">
        <GitMerge size={12} />
        {pr.number}
      </span>
    )}
  </span>
);
