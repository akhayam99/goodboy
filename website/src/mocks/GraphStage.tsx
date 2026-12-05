import type { CSSProperties } from 'react';
import { GitGraph } from './generated/icons';
import { GRAPH_WIDTH } from './GRAPH_WIDTH';
import type { GraphMode } from './GraphMode';
import { GraphNodeView } from './GraphNodeView';
import { layoutGraph } from './layoutGraph';

type Props = {
  readonly mode: GraphMode;
  readonly layout: ReturnType<typeof layoutGraph>;
};

type LaneStyle = CSSProperties & {
  readonly '--h'?: number;
  readonly '--d'?: number;
};

const FLOW_SECONDS = 3.2;

export const GraphStage = ({ mode, layout }: Props) => {
  const { nodes, edges, hulls, top, height } = layout;
  const laneOf = new Map(mode.lanes.map((lane) => [lane.id, lane]));
  const lastDepth = Math.max(...nodes.map((node) => node.depth));
  const hasLabels = mode.key !== 'many';

  return (
    <div className="wgStage" style={{ width: GRAPH_WIDTH, height }}>
      <svg
        className="wgEdges"
        width={GRAPH_WIDTH}
        height={height}
        viewBox={`0 ${top} ${GRAPH_WIDTH} ${height}`}
        aria-hidden="true"
      >
        {(hasLabels ? hulls : []).map((hull) => {
          const style: LaneStyle = { '--h': hull.hue };
          return <polygon key={hull.id} className="wgHull" points={hull.points} style={style} />;
        })}
        {edges.map((edge) => {
          const lane = edge.lane === null ? undefined : laneOf.get(edge.lane);
          const style: LaneStyle = {
            ...(lane === undefined ? {} : { '--h': lane.hue }),
            '--d': edge.depth,
          };
          return (
            <g
              key={edge.id}
              className="wgEdge"
              data-lane={lane === undefined ? undefined : ''}
              style={style}
            >
              <path d={edge.d} pathLength={1} />
              <circle cx={edge.a[0]} cy={edge.a[1]} r={2.5} />
              <circle cx={edge.b[0]} cy={edge.b[1]} r={2.5} />
              <circle className="wgFlow" r={2.5}>
                <animateMotion
                  dur={`${FLOW_SECONDS}s`}
                  begin={`${(edge.depth * 0.45).toFixed(2)}s`}
                  repeatCount="indefinite"
                  path={edge.d}
                />
              </circle>
            </g>
          );
        })}
      </svg>
      <div className="wgPlane" style={{ top: -top }}>
        {hasLabels
          ? hulls.map((hull) => {
              const style: CSSProperties & { readonly '--h': number } = {
                '--h': hull.hue,
                left: hull.labelX,
                top: hull.labelY,
              };
              return (
                <div key={hull.id} className="wgLaneLabel" style={style}>
                  <span className="wgRepoDot" aria-hidden="true" />
                  <span className="wgRepoName">{hull.repo}</span>
                  <span className="wgBranch">
                    <GitGraph size={11} />
                    {hull.branch}
                  </span>
                </div>
              );
            })
          : null}
        {nodes.map((node) => {
          const lane = node.lane === undefined ? undefined : laneOf.get(node.lane);
          return (
            <GraphNodeView
              key={node.id}
              node={node}
              lane={lane === undefined ? null : { repo: lane.repo, hue: lane.hue }}
              isLast={node.depth === lastDepth}
            />
          );
        })}
      </div>
    </div>
  );
};
