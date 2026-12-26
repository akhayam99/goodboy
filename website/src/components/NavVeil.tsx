import './NavVeil.css';

type Props = {
  readonly isShown: boolean;
};

export const NavVeil = ({ isShown }: Props) => (
  <div className="navVeil" data-shown={isShown ? '' : undefined} aria-hidden="true" />
);
