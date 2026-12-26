import type { CSSProperties } from 'react';
import { BrandMark, type BrandId } from '../components/BrandIcons';
import { RoleGlyph, type RoleGlyphName } from './RoleGlyph';
import { Scene } from './Scene';

type Bar = {
  readonly from: number;
  readonly to: number;
  readonly brand: BrandId;
  readonly text: string;
};

type Lane = {
  readonly role: RoleGlyphName;
  readonly name: string;
  readonly bars: readonly Bar[];
};

type BarStyle = CSSProperties & {
  readonly '--from': string;
  readonly '--size': string;
  readonly '--at': number;
};

type BarParams = {
  readonly bar: Bar;
};

const LANES: readonly Lane[] = [
  {
    role: 'scout',
    name: 'Scout',
    bars: [
      { from: 0, to: 20, brand: 'anthropic', text: 'Finds the bug' },
      { from: 24, to: 46, brand: 'gemini', text: 'Reads the ledger' },
    ],
  },
  {
    role: 'implementer',
    name: 'Implementer',
    bars: [
      { from: 24, to: 42, brand: 'anthropic', text: 'Writes code' },
      { from: 43, to: 60, brand: 'codex', text: 'Goes on' },
    ],
  },
  {
    role: 'tester',
    name: 'Tester',
    bars: [{ from: 61, to: 80, brand: 'codex', text: 'Runs the tests' }],
  },
  {
    role: 'reviewer',
    name: 'Reviewer',
    bars: [{ from: 81, to: 100, brand: 'cursor', text: 'Reviews it' }],
  },
];

const styleOf = ({ bar }: BarParams): BarStyle => ({
  '--from': `${bar.from}%`,
  '--size': `${bar.to - bar.from}%`,
  '--at': bar.from,
});

export const TeamScene = () => (
  <Scene
    className="teamScene"
    label="Four agents on one task over fourteen minutes. Claude reaches its limit halfway and Codex goes on with the same notes"
  >
    <div className="teamAxis">
      <span>Start</span>
      <span>5 min</span>
      <span>10 min</span>
      <span>14 min</span>
    </div>
    <div className="teamLanes">
      {LANES.map((lane) => (
        <div key={lane.name} className="teamLane">
          <span className="teamName">
            <RoleGlyph name={lane.role} />
            {lane.name}
          </span>
          <span className="teamTrack">
            {lane.bars.map((bar) => (
              <span key={bar.text} className="teamBar" style={styleOf({ bar })}>
                <BrandMark brand={bar.brand} size={15} className={`mark mark-${bar.brand}`} />
                <span>{bar.text}</span>
              </span>
            ))}
          </span>
        </div>
      ))}
      <span className="teamLimit">
        <span>Claude reached its limit</span>
      </span>
    </div>
  </Scene>
);
