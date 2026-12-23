const THINKING = 'Thinking';

type Props = {
  readonly label: string | null;
};

export const WorkingLine = ({ label }: Props) => (
  <p
    role="status"
    data-assistant-working=""
    className="min-w-0 truncate text-meta text-faint-foreground"
  >
    {label === null ? THINKING : `Looking at ${label.toLowerCase()}`}
  </p>
);
