import { Scene } from './Scene';
import { stepStyle } from './stepStyle';

const LINES = [
  { text: '$ pnpm test webhooks', tone: 'quiet' },
  { text: 'one event, three deliveries', tone: 'done' },
  { text: 'two events at the same moment', tone: 'done' },
  { text: 'an unknown error is thrown again', tone: 'done' },
  { text: '6 tests passed in 1.84 s', tone: 'loud' },
];

export const TerminalScene = () => (
  <Scene className="terminalScene" label="A terminal beside the work, where six tests pass">
    {LINES.map((line, index) => (
      <p key={line.text} data-tone={line.tone} data-step="" style={stepStyle({ n: index })}>
        {line.text}
      </p>
    ))}
  </Scene>
);
