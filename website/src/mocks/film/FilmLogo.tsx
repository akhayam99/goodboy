import { DogMascot } from '../../components/DogMascot';

type Props = {
  readonly className: string;
  readonly size: number;
};

export const FilmLogo = ({ className, size }: Props) => (
  <span className={className}>
    <span className="fmLogoTile">
      <DogMascot size={size} color="#fff" />
    </span>
  </span>
);
