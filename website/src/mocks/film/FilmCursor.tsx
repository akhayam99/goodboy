type Props = {
  readonly className: string;
};

export const FilmCursor = ({ className }: Props) => (
  <svg
    className={`fmCursor ${className}`}
    width="22"
    height="22"
    viewBox="0 0 20 20"
    aria-hidden="true"
  >
    <path d="M3 2 L3 16 L7 12.5 L9.6 18 L12 17 L9.4 11.6 L14.5 11.4 Z" />
  </svg>
);
