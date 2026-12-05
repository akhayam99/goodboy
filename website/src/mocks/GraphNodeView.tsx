import type { CSSProperties } from 'react';
import { BrandMark } from '../components/BrandIcons';
import { Check, GitGraph, Waypoints } from './generated/icons';
import { KindGlyph } from './kit/KindGlyph';
import { AGENT_KIND_PALETTE } from './kit/spec';
import type { GraphMode } from './GraphMode';

type Props = {
  readonly node: GraphMode['nodes'][number] & {
    readonly x: number;
    readonly w: number;
    readonly depth: number;
  };
  readonly lane: { readonly repo: string; readonly hue: number } | null;
  readonly isLast: boolean;
};

type NodeStyle = CSSProperties & {
  readonly '--x': string;
  readonly '--y': string;
  readonly '--w': string;
  readonly '--d': number;
  readonly '--h'?: number;
  readonly '--r'?: number;
};

export const GraphNodeView = ({ node, lane, isLast }: Props) => {
  const style: NodeStyle = {
    '--x': `${node.x}px`,
    '--y': `${node.y}px`,
    '--w': `${node.w}px`,
    '--d': node.depth,
    '--r': Math.round(node.y),
    ...(lane === null ? {} : { '--h': lane.hue }),
  };
  if (node.kind === 'lead') {
    return (
      <div className="wgNode wgLead" style={style} role="img" aria-label="Lead">
        <Waypoints size={18} />
      </div>
    );
  }
  if (node.kind === 'repo') {
    return (
      <div className="wgNode wgRepo" style={style} data-lane="">
        <span className="wgRepoDot" aria-hidden="true" />
        <span className="wgRepoName">{lane?.repo}</span>
        <span className="wgTree">
          <GitGraph size={11} />
          {node.worktree}
        </span>
      </div>
    );
  }
  if (node.kind === 'more') {
    return (
      <div className="wgNode wgRepo wgMore" style={style}>
        {node.text}
      </div>
    );
  }
  if (node.kind === 'task') {
    return (
      <div className="wgNode wgTask" style={style} data-lane="">
        <Waypoints size={12} className="wgTaskLead" />
        <span className="wgTaskText">{node.text}</span>
        <Check size={12} className="wgTaskDone" />
      </div>
    );
  }
  return (
    <div
      className="wgNode"
      style={style}
      data-lane={lane === null ? undefined : ''}
      data-last={isLast ? '' : undefined}
    >
      <span className="wgPill">
        <KindGlyph kind={node.kind} className="wgGlyph" />
        <span className="wgRole">{AGENT_KIND_PALETTE[node.kind].label}</span>
      </span>
      {node.model === undefined ? null : (
        <span className="wgModel">
          <BrandMark brand={node.model.provider} size={10} />
          {node.model.name}
        </span>
      )}
    </div>
  );
};
