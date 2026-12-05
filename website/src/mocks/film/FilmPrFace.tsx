import { CircleCheck, GitMerge } from '../generated/icons';
import type { FilmPr } from './FilmPr';
import type { FilmProject } from './FilmProject';
import type { FilmVars } from './FilmVars';
import { FilmPrChecks } from './FilmPrChecks';
import { FilmProjectFace } from './FilmProjectFace';
import { FilmThread } from './FilmThread';

type Props = {
  readonly pr: FilmPr;
  readonly project: FilmProject;
};

export const FilmPrFace = ({ pr, project }: Props) => {
  const press = pr.lane === 'web' ? 'pressWeb' : 'pressPay';
  const style: FilmVars = { '--press': `var(--${press})` };
  return (
    <div className="fmPrFace">
      <span className="fmPrTop">
        <FilmProjectFace project={project} pr={pr} className="fmPrGhost" />
        <span className="fmPrimary fmMerge fmPress" data-film-click={press} style={style}>
          <span className="fmMergeIdle">Merge</span>
          <span className="fmMergeDone">
            <GitMerge size={14} />
            Merged
          </span>
        </span>
      </span>
      <p className="fmPrTitle">
        {pr.title}{' '}
        <span className="fmBadge">
          <span className="fmBadgeOpen">Open</span>
          <span className="fmBadgeMerged">Merged</span>
        </span>
      </p>
      <p className="fmPrMeta">into main · {pr.changes} files changed</p>
      <span className="fmPrStrip">
        <span className="fmPrTabs">
          <span data-active={pr.lane === 'web' ? '' : undefined}>Conversation</span>
          <span>
            Changes <em>{pr.changes}</em>
          </span>
          <span data-active={pr.lane === 'pay' ? '' : undefined}>
            Checks <em>4</em>
          </span>
        </span>
        <span className="fmPrReady">
          <CircleCheck size={15} className="fmOk" />
          Checks passed, review approved
        </span>
      </span>
      <div className="fmPrBody">{pr.lane === 'web' ? <FilmThread /> : <FilmPrChecks />}</div>
    </div>
  );
};
