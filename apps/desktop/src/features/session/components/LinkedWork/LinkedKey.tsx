type Props = {
  readonly identifier: string;
};

export const LinkedKey = ({ identifier }: Props) => (
  <span
    data-linked-key=""
    className="w-(--linked-key) shrink-0 truncate text-code text-muted-foreground"
  >
    {identifier}
  </span>
);
