type Props = {
  readonly isLast: boolean;
};

export const RunHelperLine = ({ isLast }: Props) => (
  <span aria-hidden className="absolute inset-y-0 -left-5 w-4">
    <span className="absolute top-0 left-0 h-4.5 w-px bg-border" />
    <span className="absolute top-4.5 left-0 h-px w-full bg-border" />
    {isLast ? null : <span className="absolute inset-y-0 left-0 w-px bg-border" />}
  </span>
);
