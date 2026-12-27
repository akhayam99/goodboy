import { DogMascot } from './DogMascot';

type Props = {
  readonly href?: string;
};

const CIRCLE_PX = 48;
const MARK_SCALE = 0.62;

export const Logo = ({ href = '/' }: Props) => (
  <a className="logo" href={href}>
    <span className="logoMark" style={{ width: CIRCLE_PX, height: CIRCLE_PX }}>
      <DogMascot size={CIRCLE_PX * MARK_SCALE} color="#fff" />
    </span>
    <span className="logoWord">Goodboy</span>
  </a>
);
