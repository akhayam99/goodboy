import { Scene } from './Scene';
import { stepStyle } from './stepStyle';

const WAVE = [4, 9, 16, 11, 22, 30, 18, 26, 34, 21, 12, 24, 31, 17, 27, 14, 20, 9, 15, 6, 10, 4];

export const VoiceScene = () => (
  <Scene
    className="voiceScene"
    label="A spoken request, merge 318 and archive the session, split into two steps: the first is done and the second waits for a yes"
  >
    <div className="voiceWave">
      {WAVE.map((height, index) => (
        <i key={`${index}-${height}`} style={{ height, animationDelay: `${index * 45}ms` }} />
      ))}
    </div>
    <p className="voiceWords">Merge 318 and archive the session</p>
    <ul className="voiceSteps">
      <li data-tone="done" data-step="" style={stepStyle({ n: 3 })}>
        Merged payments-api #318
      </li>
      <li data-tone="asks" data-step="" style={stepStyle({ n: 5 })}>
        Archive this session?
      </li>
    </ul>
  </Scene>
);
