import { ROW } from './heroCheckoutRow';

const MUTED = 'rgb(139 146 160)';

type LineParams = {
  readonly name: string;
  readonly note: string;
  readonly price: string;
};

export const HeroCheckoutLine = ({ name, note, price }: LineParams) => (
  <div style={ROW}>
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <span style={{ fontWeight: 500 }}>{name}</span>
      <span style={{ color: MUTED, fontSize: 12 }}>{note}</span>
    </div>
    <span style={{ fontWeight: 500 }}>{price}</span>
  </div>
);
