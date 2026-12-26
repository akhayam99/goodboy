import './LiveRun.css';
import { useLiveRun } from '../../../../hooks/useLiveRun';
import { useSettle } from '../../../../hooks/useSettle';
import { LiveAgent, type LiveState } from './LiveAgent';
import { RoleGlyph } from '../../../../scenes/RoleGlyph';
import { LivePlan } from './LivePlan';
import { LiveResult } from './LiveResult';
import { LiveSidebar } from './LiveSidebar';
import type { RunPhase } from './RunPhase';

const STATUS = {
  scouting: 'A Scout reads the code',
  found: 'The Lead writes a plan',
  plan: 'Needs your approval',
  building: 'An Implementer writes the code',
  testing: 'A Tester runs the tests',
  reviewing: 'A Reviewer reads the change',
  ready: 'Done, nothing is online yet',
  opened: 'Waiting for the checks',
  passed: 'Ready to merge',
  merged: 'Merged',
} as const satisfies Record<RunPhase, string>;

const COST = {
  scouting: '$0.06',
  found: '$0.09',
  plan: '$0.14',
  building: '$0.31',
  testing: '$0.48',
  reviewing: '$0.62',
  ready: '$0.71',
  opened: '$0.71',
  passed: '$0.71',
  merged: '$0.71',
} as const satisfies Record<RunPhase, string>;

type ToneParams = {
  readonly phase: RunPhase;
};

const toneOf = ({ phase }: ToneParams) => {
  if (phase === 'plan') {
    return 'asks';
  }
  return ['ready', 'passed', 'merged'].includes(phase) ? 'done' : 'running';
};

const TESTER_NOTES = {
  waiting: 'After the code',
  running: 'Running the tests',
  done: '6 tests pass',
} as const satisfies Record<LiveState, string>;

const REVIEWER_NOTES = {
  waiting: 'After the tests',
  running: 'Reading the diff',
  done: 'No problems found',
} as const satisfies Record<LiveState, string>;

type StateParams = {
  readonly isDone: boolean;
  readonly isNext: boolean;
};

const stateOf = ({ isDone, isNext }: StateParams): LiveState => {
  if (isDone) {
    return 'done';
  }
  return isNext ? 'running' : 'waiting';
};

type NoteParams = StateParams & {
  readonly notes: Readonly<Record<LiveState, string>>;
};

const noteOf = ({ isDone, isNext, notes }: NoteParams) => notes[stateOf({ isDone, isNext })];

export const LiveRun = () => {
  const { ref, phase, isWaiting, hasReached, advance, restart, hold, release } = useLiveRun();
  const listRef = useSettle<HTMLDivElement>({ changedBy: phase });
  const tone = toneOf({ phase });
  const isFound = hasReached({ phase: 'found' });
  const isBuilt = hasReached({ phase: 'testing' });
  const isTested = hasReached({ phase: 'reviewing' });
  const isReviewed = hasReached({ phase: 'ready' });

  return (
    <div
      ref={ref}
      className="live"
      role="group"
      aria-label="A run in Goodboy that you can try"
      data-hero-capture=""
      data-nosnippet=""
      onMouseEnter={hold}
      onMouseLeave={release}
    >
      <LiveSidebar tone={tone} />
      <div className="livePane">
        <div className="liveHead">
          <p className="liveTitle">Credit every event once</p>
          <p className="liveStatus" data-tone={tone}>
            <span key={phase}>{STATUS[phase]}</span>
          </p>
        </div>
        <div className="liveScroll">
          <div className="liveList" ref={listRef}>
            <p className="liveGoal">
              Retried webhooks credit the ledger twice. Find out why and fix it.
            </p>
            <LiveAgent
              name="Scout"
              job="Find where a retry credits twice"
              note={
                isFound
                  ? 'The guard checks the delivery id, and a retry has a new one'
                  : 'Reading applyWebhook.ts'
              }
              brand="anthropic"
              weight="Light"
              state={isFound ? 'done' : 'running'}
              icon={<RoleGlyph name="scout" />}
            />
            {phase === 'plan' ? <LivePlan isPaused={isWaiting} onApprove={advance} /> : null}
            {hasReached({ phase: 'building' }) ? (
              <>
                <p className="liveNote">You approved the plan</p>
                <LiveAgent
                  name="Implementer"
                  job="Store the event id with each credit"
                  note={isBuilt ? '4 files changed' : 'Editing postCredit.ts'}
                  brand="codex"
                  weight="Standard"
                  state={isBuilt ? 'done' : 'running'}
                  icon={<RoleGlyph name="implementer" />}
                />
                <LiveAgent
                  name="Tester"
                  job="Test three retries, and two at once"
                  note={noteOf({ isDone: isTested, isNext: isBuilt, notes: TESTER_NOTES })}
                  brand="anthropic"
                  weight="Standard"
                  state={stateOf({ isDone: isTested, isNext: isBuilt })}
                  icon={<RoleGlyph name="tester" />}
                />
                <LiveAgent
                  name="Reviewer"
                  job="Review the change"
                  note={noteOf({ isDone: isReviewed, isNext: isTested, notes: REVIEWER_NOTES })}
                  brand="codex"
                  weight="Heavy"
                  state={stateOf({ isDone: isReviewed, isNext: isTested })}
                  icon={<RoleGlyph name="reviewer" />}
                />
              </>
            ) : null}
            {phase === 'ready' || phase === 'opened' || phase === 'passed' || phase === 'merged' ? (
              <LiveResult phase={phase} onAct={phase === 'merged' ? restart : advance} />
            ) : null}
          </div>
        </div>
        <div className="liveComposer" aria-hidden="true">
          <span>Message the Lead</span>
          <span className="liveCost">
            <span>Works on its own</span>
            <span>{COST[phase]} of $10.00</span>
          </span>
        </div>
      </div>
    </div>
  );
};
