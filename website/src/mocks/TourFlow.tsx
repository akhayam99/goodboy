import './filmStage.css';
import './TourFlow.css';
import { type CSSProperties } from 'react';
import { Check, GitPullRequest, Waypoints } from './generated/icons';
import { InboxSourceGlyph } from './InboxSourceGlyph';
import { KindGlyph } from './kit/KindGlyph';
import { TOUR_AGENTS } from './TOUR_AGENTS';
import { TOUR_BEATS } from './TOUR_BEATS';
import { TOUR_CAPTIONS } from './TOUR_CAPTIONS';
import { TOUR_CHECKS } from './TOUR_CHECKS';
import { TOUR_TASKS } from './TOUR_TASKS';
import { useLoopBeats } from './useLoopBeats';

type IndexStyle = CSSProperties & {
  readonly '--i': number;
};

export const TourFlow = () => {
  const { stageRef } = useLoopBeats({ beats: TOUR_BEATS, durationMs: 12000, holdMs: 3000 });

  return (
    <div className="film st">
      <div
        ref={stageRef}
        className="filmStage"
        data-beat="0"
        role="img"
        aria-label="Tasks from GitHub, Linear, Jira, Sentry and Slack arrive in one list. You pick one, a Lead takes it, agents plan, write and review the change, a pull request opens, checks pass and you merge."
      >
        <div className="filmCaptions" aria-hidden="true">
          {TOUR_CAPTIONS.map((caption, index) => (
            <p key={caption} className="filmCaption" data-index={index}>
              {caption}
            </p>
          ))}
        </div>
        <div className="stColumn" aria-hidden="true">
          {TOUR_TASKS.map((task, index) => {
            const style: IndexStyle = { '--i': index };
            if (!task.isPicked) {
              return (
                <div key={task.id} className="stRow" style={style}>
                  <InboxSourceGlyph id={task.source} size={18} />
                  <span className="stRef">{task.ref}</span>
                  <span className="stTitle">{task.title}</span>
                </div>
              );
            }
            return (
              <div key={task.id} className="stCard" style={style}>
                <div className="stCardHead">
                  <InboxSourceGlyph id={task.source} size={18} />
                  <span className="stRef">{task.ref}</span>
                  <span className="stTitle">{task.title}</span>
                  <span className="stBadges">
                    <span className="stBadge stBadgeOpen">Open</span>
                    <span className="stBadge stBadgeLead">
                      <Waypoints size={13} />
                      Lead
                    </span>
                    <span className="stBadge stBadgeDone">Merged</span>
                  </span>
                </div>
                <div className="stBody">
                  <ul className="stAgents">
                    {TOUR_AGENTS.map((agent, agentIndex) => {
                      const agentStyle: IndexStyle = { '--i': agentIndex };
                      return (
                        <li key={agent.kind} className="stAgent" style={agentStyle}>
                          <KindGlyph kind={agent.kind} />
                          <span className="stAgentRole">{agent.role}</span>
                          <span className="stAgentModel">{agent.model}</span>
                          <span className="stBar">
                            <span className="stBarFill" />
                          </span>
                          <span className="stAgentNote">
                            <Check size={13} />
                            {agent.note}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="stPr">
                    <div className="stPrHead">
                      <GitPullRequest size={16} />
                      <span className="stPrNumber">#318</span>
                      <span className="stPrTitle">Keep one charge on split refunds</span>
                    </div>
                    <p className="stPrMeta">
                      <span className="stMono">cas-231-split-refunds</span>
                      <span>into</span>
                      <span className="stMono">main</span>
                      <span className="stDiff">
                        <span className="stAdd">+84</span>
                        <span className="stDel">-12</span>
                      </span>
                    </p>
                    <ul className="stChecks">
                      {TOUR_CHECKS.map((check, checkIndex) => {
                        const checkStyle: IndexStyle = { '--i': checkIndex };
                        return (
                          <li key={check} className="stCheck" style={checkStyle}>
                            <span className="stCheckMark">
                              <span className="stCheckRing" />
                              <Check size={12} />
                            </span>
                            {check}
                          </li>
                        );
                      })}
                    </ul>
                    <span className="stMerge">
                      <span className="stMergeIdle">Merge</span>
                      <span className="stMergeDone">
                        <Check size={14} />
                        Merged
                      </span>
                    </span>
                  </div>
                </div>
                <span className="stCardEdge" />
              </div>
            );
          })}
        </div>
        <div className="filmScrub" aria-hidden="true">
          <span className="filmScrubFill" />
        </div>
      </div>
    </div>
  );
};
