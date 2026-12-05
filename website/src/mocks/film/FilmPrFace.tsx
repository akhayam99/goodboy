import { CircleCheck, GitBranch, GitMerge } from '../generated/icons';
import type { FilmPr } from './FilmPr';
import { FilmCursor } from './FilmCursor';
import { FilmPrChecks } from './FilmPrChecks';
import { FilmThread } from './FilmThread';

type Props = {
  readonly pr: FilmPr;
};

export const FilmPrFace = ({ pr }: Props) => (
  <div className="fmPrFace">
    <span className="fmPrTop">
      <span className="fmDot" />
      <span className="fmHeadName">{pr.repo}</span>
      <span className="fmPrBranch">
        <GitBranch size={12} />
        {pr.branch}
      </span>
      <span className="fmPrimary fmMerge">
        <span className="fmMergeIdle">Merge</span>
        <span className="fmMergeDone">
          <GitMerge size={14} />
          Merged
        </span>
        <FilmCursor className="fmCursorMerge" />
      </span>
    </span>
    <p className="fmPrTitle">
      {pr.title}{' '}
      <span className="fmBadge">
        <span className="fmBadgeOpen">Open</span>
        <span className="fmBadgeMerged">Merged</span>
      </span>
    </p>
    <p className="fmPrMeta">
      {pr.number} · {pr.branch} into main
    </p>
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
