type Props = {
  readonly label: string;
};

export const WorkingLine = ({ label }: Props) => (
  <p
    role="status"
    data-assistant-working=""
    className="min-w-0 truncate text-meta text-faint-foreground"
  >
    {`Looking at ${label.toLowerCase()}`}
  </p>
);
