import type { RunPhase } from './RunPhase';

const RESULTS = {
  ready: {
    title: 'The branch is ready',
    text: '3 commits, 6 files. Every test passes.',
    action: 'Open pull request',
  },
  opened: { title: 'Pull request #318 is open', text: 'Checks run, 3 of 5 done.', action: null },
  passed: {
    title: 'Pull request #318 can merge',
    text: 'All 5 checks pass, and it fits on main.',
    action: 'Merge',
  },
  merged: {
    title: 'Pull request #318 is merged',
    text: 'Issue HBL-412 is closed.',
    action: 'Run it again',
  },
} as const;

type Props = {
  readonly phase: Extract<RunPhase, keyof typeof RESULTS>;
  readonly onAct: () => void;
};

export const LiveResult = ({ phase, onAct }: Props) => {
  const result = RESULTS[phase];

  return (
    <div className="liveCard liveResult" data-phase={phase}>
      <div className="liveResultText" key={phase}>
        <p className="liveCardTitle">{result.title}</p>
        <p className="liveCardText">{result.text}</p>
      </div>
      {result.action === null ? (
        <span className="liveSpinner" aria-hidden="true" />
      ) : (
        <button
          type="button"
          className={phase === 'merged' ? 'liveButton quiet' : 'liveButton'}
          onClick={onAct}
        >
          <span>{result.action}</span>
        </button>
      )}
    </div>
  );
};
