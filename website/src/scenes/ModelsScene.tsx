import { BrandMark, type BrandId } from '../components/BrandIcons';
import { Scene } from './Scene';
import { stepStyle } from './stepStyle';

type Pick = {
  readonly job: string;
  readonly weight: 'Light' | 'Standard' | 'Heavy';
  readonly brand: BrandId;
  readonly model: string;
};

const PICKS: readonly Pick[] = [
  { job: 'Rename a flag', weight: 'Light', brand: 'anthropic', model: 'Haiku 5.5' },
  { job: 'Update the changelog', weight: 'Light', brand: 'codex', model: 'GPT Luna 6' },
  {
    job: 'Add a database index',
    weight: 'Standard',
    brand: 'anthropic',
    model: 'Sonnet 5.6',
  },
  {
    job: 'Test two events at once',
    weight: 'Standard',
    brand: 'codex',
    model: 'GPT Sol 6.2',
  },
  { job: 'Find the double credit', weight: 'Heavy', brand: 'anthropic', model: 'Opus 5.6' },
];

const FILL = { Light: 1, Standard: 2, Heavy: 3 } as const satisfies Record<Pick['weight'], number>;

export const ModelsScene = () => (
  <Scene
    className="modelsScene"
    label="Five steps, each with its weight and the model that takes it: small edits go to light models and the hard bug to a heavy one"
  >
    <ul className="sceneRows">
      {PICKS.map((pick, index) => (
        <li key={pick.job} className="modelRow">
          <span className="modelJob">{pick.job}</span>
          <span className="modelWeight" data-fill={FILL[pick.weight]}>
            <i />
            <i />
            <i />
            {pick.weight}
          </span>
          <span className="modelName" data-step="" style={stepStyle({ n: index + 1 })}>
            <BrandMark brand={pick.brand} size={16} className={`mark mark-${pick.brand}`} />
            {pick.model}
          </span>
        </li>
      ))}
    </ul>
  </Scene>
);
