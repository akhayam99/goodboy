import { Scene } from './Scene';
import { stepStyle } from './stepStyle';

const LINES = [
  { number: 23, text: 'if (isDuplicate(error)) {' },
  { number: 24, text: '  return { credited: false };' },
  { number: 25, text: '}' },
  { number: 26, text: 'throw error;' },
];

const FIX = ["log.warn('not credited', {", '  eventId: event.id,', '});'];

export const ReviewScene = () => (
  <Scene
    className="reviewScene"
    label="A comment on line 26 of applyWebhook.ts, with the fix an agent prepared right below it"
  >
    <p className="codeHead">
      <span>applyWebhook.ts</span>
      <span className="codeCount">
        <b>+20</b> <i>−10</i>
      </span>
    </p>
    <div className="codeLines">
      {LINES.map((line) => (
        <p key={line.number} className="codeLine">
          <span>{line.number}</span>
          <code>{line.text}</code>
        </p>
      ))}
    </div>
    <div className="sceneCard" data-step="" style={stepStyle({ n: 1 })}>
      <p className="reviewWho">
        <span>You</span>
        <span className="sceneReady" data-step="" style={stepStyle({ n: 4 })}>
          Fix ready
        </span>
      </p>
      <p className="reviewText">Say which event failed before this rethrows.</p>
      <div className="codeLines added" data-step="" style={stepStyle({ n: 5 })}>
        {FIX.map((line) => (
          <p key={line} className="codeLine">
            <span>+</span>
            <code>{line}</code>
          </p>
        ))}
      </div>
      <p className="sceneActions" data-step="" style={stepStyle({ n: 6 })}>
        <span className="sceneButton">Apply</span>
        <span className="sceneQuiet">Reply</span>
      </p>
    </div>
  </Scene>
);
