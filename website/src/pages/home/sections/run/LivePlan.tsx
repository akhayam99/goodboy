const STEPS = [
  'Store the event id with each credit',
  'Test three retries, and two at once',
  'Review the change',
];

type Props = {
  readonly isPaused: boolean;
  readonly onApprove: () => void;
};

export const LivePlan = ({ isPaused, onApprove }: Props) => (
  <div className="liveCard" data-asks="">
    <p className="liveAsk">The Lead asks</p>
    <p className="liveCardTitle">Approve this plan?</p>
    <ol className="livePlanSteps">
      {STEPS.map((step) => (
        <li key={step}>{step}</li>
      ))}
    </ol>
    <button
      type="button"
      className="liveButton"
      data-paused={isPaused ? '' : undefined}
      onClick={onApprove}
    >
      <span>Approve and build</span>
    </button>
  </div>
);
