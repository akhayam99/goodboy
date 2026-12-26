import { Scene } from './Scene';
import { stepStyle } from './stepStyle';

const STEPS = [
  'Store the event id with each credit',
  'Check that the ledger keeps one posting',
  'Test one event that arrives three times',
  'Test two that arrive at the same moment',
];

export const PlanScene = () => (
  <Scene
    className="planScene"
    label="A plan of four steps. The last one was added after a message, and the button says Approve and build"
  >
    <p className="sceneBubble" data-step="" style={stepStyle({ n: 0 })}>
      Also test two webhooks that arrive at the same moment.
    </p>
    <div className="sceneCard" data-step="" style={stepStyle({ n: 1 })}>
      <p className="sceneAsk">The Lead asks</p>
      <p className="sceneTitle">Approve this plan?</p>
      <ol className="planList">
        {STEPS.map((step, index) => (
          <li key={step} data-step="" style={stepStyle({ n: index + 2 })}>
            <span className="planNumber">{index + 1}</span>
            <span>{step}</span>
            {index === STEPS.length - 1 ? <span className="planNew">New</span> : null}
          </li>
        ))}
      </ol>
      <p className="sceneActions" data-step="" style={stepStyle({ n: 6 })}>
        <span className="sceneButton">Approve and build</span>
        <span className="sceneQuiet">Read the plan</span>
      </p>
    </div>
  </Scene>
);
