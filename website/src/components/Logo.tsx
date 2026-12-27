import { DogMascot } from './DogMascot';

type Props = {
  readonly href?: string;
};

const MARK_PX = 32;

export const Logo = ({ href = '/' }: Props) => (
  <a className="logo" href={href}>
    <DogMascot size={MARK_PX} color="#fff" />
    <span className="logoWord">Goodboy</span>
  </a>
);
