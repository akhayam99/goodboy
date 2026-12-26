import type { CSSProperties } from 'react';
import { BrandMark, type BrandId } from '../components/BrandIcons';
import { Scene } from './Scene';

type SpendStyle = CSSProperties & {
  readonly '--share': number;
};

type Plan = {
  readonly brand: BrandId;
  readonly name: string;
  readonly text: string;
  readonly share: number;
  readonly tone: 'asks' | 'runs';
};

type ShareParams = {
  readonly share: number;
};

const PLANS: readonly Plan[] = [
  { brand: 'anthropic', name: 'Claude', text: '$151 of $170', share: 0.89, tone: 'asks' },
  { brand: 'codex', name: 'Codex', text: '$62 of $200', share: 0.31, tone: 'runs' },
  { brand: 'cursor', name: 'Cursor', text: '$18 of $60', share: 0.3, tone: 'runs' },
];

const shareStyle = ({ share }: ShareParams): SpendStyle => ({ '--share': share });

export const SpendScene = () => (
  <Scene label="The spend of the month for three providers. Claude is at 89 percent of its limit">
    <p className="sceneTitle">This month</p>
    <ul className="sceneRows">
      {PLANS.map((plan) => (
        <li key={plan.name} className="spendRow">
          <span className="spendName">
            <BrandMark brand={plan.brand} size={16} className={`mark mark-${plan.brand}`} />
            {plan.name}
          </span>
          <span className="sceneMeta">{plan.text}</span>
          <span className="spendTrack">
            <i data-tone={plan.tone} style={shareStyle({ share: plan.share })} />
          </span>
        </li>
      ))}
    </ul>
    <p className="contextReader">New work goes to Codex once Claude reaches its limit</p>
  </Scene>
);
