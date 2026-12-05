import { BrandMark } from '../../components/BrandIcons';
import { Check, GitPullRequest } from '../generated/icons';
import { KindGlyph } from '../kit/KindGlyph';
import { AGENT_KIND_PALETTE } from '../kit/spec';
import type { FilmChapter } from './FilmChapter';
import { FILM_AGENTS } from './FILM_AGENTS';
import { FILM_GRAPH } from './FILM_GRAPH';
import { FILM_PRS } from './FILM_PRS';
import { FILM_TASKS } from './FILM_TASKS';
import { FILM_TOOLS } from './FILM_TOOLS';
import { FilmTag } from './FilmTag';

type Props = {
  readonly id: FilmChapter['id'];
};

const TASKS = FILM_TASKS.flatMap((group) => group.tasks);
const STOPPED = FILM_GRAPH.find((node) => node.id === 'iw');
const WORKERS = FILM_GRAPH.filter((node) => node.kind !== 'tester' && node.kind !== 'reviewer');
const REVIEW = FILM_GRAPH.filter((node) => node.kind === 'tester' || node.kind === 'reviewer');

export const FilmStill = ({ id }: Props) => {
  switch (id) {
    case 'tour':
      return (
        <div className="fsList" aria-hidden="true">
          <div className="fsChips">
            {[...FILM_TOOLS, ...FILM_AGENTS].map((tool) => (
              <span key={tool.brand} className="fsChip" data-brand={tool.brand}>
                <BrandMark brand={tool.brand} size={16} />
                {tool.name}
              </span>
            ))}
          </div>
        </div>
      );
    case 'task':
      return (
        <ul className="fsList" aria-hidden="true">
          {TASKS.map((task) => (
            <li key={task.title} className="fsRow" data-picked={task.isPicked ? '' : undefined}>
              <BrandMark brand={task.source} size={16} />
              <span className="fsRef">{task.ref}</span>
              <span className="fsText">{task.title}</span>
              {task.isPicked ? <span className="fsBadge">Start session</span> : null}
            </li>
          ))}
        </ul>
      );
    case 'workspace':
      return (
        <div className="fsList" aria-hidden="true">
          <div className="fsChips">
            {FILM_PRS.map((pr) => (
              <span key={pr.lane} className="fsChip" data-lane={pr.lane}>
                <span className="fmDot" />
                {pr.repo}
              </span>
            ))}
            <span className="fsChip">infra</span>
            <span className="fsChip">mobile</span>
            <span className="fsChip">notify-relay</span>
            <span className="fsChip">api-legacy</span>
          </div>
        </div>
      );
    case 'worktrees':
      return (
        <div className="fsList" aria-hidden="true">
          <div className="fsChips">
            {FILM_PRS.map((pr) => (
              <span key={pr.lane} className="fsChip" data-lane={pr.lane}>
                <span className="fmDot" />
                {pr.repo} {pr.branch}
              </span>
            ))}
          </div>
        </div>
      );
    case 'agents':
      return (
        <ul className="fsList" aria-hidden="true">
          {WORKERS.map((node) => (
            <li key={node.id} className="fsRow fsAgent">
              <KindGlyph kind={node.kind} />
              <span className="fsName">{AGENT_KIND_PALETTE[node.kind].label}</span>
              <FilmTag model={node.model} effort={node.effort} />
            </li>
          ))}
        </ul>
      );
    case 'context':
      return (
        <ul className="fsList" aria-hidden="true">
          {STOPPED === undefined ? null : (
            <li className="fsRow fsAgent">
              <KindGlyph kind={STOPPED.kind} />
              <span className="fsName">Implementer</span>
              <FilmTag model={STOPPED.model} effort={STOPPED.effort} />
              <span className="fsFail">Out of tokens</span>
            </li>
          )}
          <li className="fsRow fsAgent">
            <KindGlyph kind="implementer" />
            <span className="fsName">Implementer</span>
            <FilmTag model={{ provider: 'anthropic', name: 'Sonnet 5.5' }} effort="high" />
            <span className="fsCost">Briefed from shared context</span>
          </li>
        </ul>
      );
    case 'review':
      return (
        <ul className="fsList" aria-hidden="true">
          {REVIEW.map((node) => (
            <li key={node.id} className="fsRow fsAgent">
              <KindGlyph kind={node.kind} />
              <span className="fsName">{AGENT_KIND_PALETTE[node.kind].label}</span>
              <FilmTag model={node.model} effort={node.effort} />
              <Check size={12} />
            </li>
          ))}
        </ul>
      );
    case 'pull-request':
    case 'merge':
      return (
        <ul className="fsList" aria-hidden="true">
          {FILM_PRS.map((pr) => (
            <li key={pr.number} className="fsRow fsPr" data-lane={pr.lane}>
              <GitPullRequest size={16} className="fsPrIcon" />
              <span className="fsRef">{pr.number}</span>
              <span className="fsText">{pr.title}</span>
              <span className="fsMerge">{id === 'merge' ? 'Merged' : 'Merge'}</span>
            </li>
          ))}
        </ul>
      );
    case 'cleanup':
      return (
        <ul className="fsList" aria-hidden="true">
          {FILM_PRS.map((pr) => (
            <li key={pr.number} className="fsRow" data-lane={pr.lane}>
              <span className="fmDot" />
              <span className="fsName">{pr.repo}</span>
              <span className="fsRef">{pr.branch}</span>
              <span className="fsCost">Worktree removed</span>
            </li>
          ))}
        </ul>
      );
    case 'comments':
      return (
        <ul className="fsList" aria-hidden="true">
          <li className="fsRow">
            <span className="fsName">Northwind Dev</span>
            <span className="fsText">Hide the badge while the refund is still pending</span>
          </li>
          <li className="fsRow fsAgent">
            <KindGlyph kind="resolver" />
            <span className="fsName">Resolver</span>
            <span className="fsText">
              Hidden while the refund is pending. Test added in a3f9c21
            </span>
          </li>
        </ul>
      );
    case 'checks':
      return (
        <ul className="fsList" aria-hidden="true">
          <li className="fsRow">
            <span className="fsName">unit tests</span>
            <span className="fsText">test_refund_pending failed, then passed</span>
          </li>
          <li className="fsRow fsAgent">
            <KindGlyph kind="debugger" />
            <span className="fsName">Debugger</span>
            <span className="fsText">Pushed 7c1e0b4, tests pass</span>
          </li>
        </ul>
      );
    default: {
      const never: never = id;
      return never;
    }
  }
};
