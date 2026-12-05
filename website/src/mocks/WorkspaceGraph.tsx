import './WorkspaceGraph.css';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { GRAPH_WIDTH } from './GRAPH_WIDTH';
import { GRAPH_MODES } from './GRAPH_MODES';
import { GraphStage } from './GraphStage';
import { layoutGraph } from './layoutGraph';
import { readIsReduced } from './readIsReduced';
import { WorkspaceStrip } from './WorkspaceStrip';

const ADVANCE_MS = 9000;
type FitStyle = CSSProperties & {
  readonly '--fit': number;
};

export const WorkspaceGraph = () => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [index, setIndex] = useState(0);
  const [isPicked, setIsPicked] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const fitRef = useRef<HTMLDivElement | null>(null);
  const [fit, setFit] = useState(1);
  const mode = GRAPH_MODES[index] ?? GRAPH_MODES[0];

  useEffect(() => {
    const node = fitRef.current;
    if (node === null || typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(() => {
      setFit(Math.min(1, node.clientWidth / GRAPH_WIDTH));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = ref.current;
    if (node === null || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (entry !== undefined) {
          setIsVisible(entry.isIntersecting);
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (isPicked || !isVisible || readIsReduced()) {
      return;
    }
    const timer = window.setTimeout(
      () => setIndex((current) => (current + 1) % GRAPH_MODES.length),
      ADVANCE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [index, isPicked, isVisible]);

  const layout = layoutGraph({ mode });
  const fitStyle: FitStyle = {
    '--fit': fit,
    height: layout.height * fit,
  };

  return (
    <div ref={ref} className="wg">
      <div className="wgFrame">
        <div className="wgWorkspace">
          <span className="wgWorkspaceName">Harborline</span>
          <WorkspaceStrip mode={mode} />
        </div>
        <div className="wgGoalRow">
          <p className="wgGoal" key={`goal-${mode.key}`}>
            <span className="wgGoalLabel">Goal</span>
            <span className="wgGoalText">{mode.task}</span>
          </p>
          <div className="wgSegment" role="group" aria-label="A goal that touches">
            {GRAPH_MODES.map((item, itemIndex) => (
              <button
                key={item.key}
                type="button"
                className="wgSegmentButton"
                aria-pressed={itemIndex === index}
                onClick={() => {
                  setIsPicked(true);
                  setIndex(itemIndex);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <div ref={fitRef} className="wgFit" style={fitStyle}>
          <GraphStage key={mode.key} mode={mode} layout={layout} />
        </div>
      </div>
    </div>
  );
};
