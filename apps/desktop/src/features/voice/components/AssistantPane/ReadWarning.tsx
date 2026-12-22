type Props = {
  readonly label: string;
};

export const ReadWarning = ({ label }: Props) => (
  <p data-assistant-warning="" className="min-w-0 text-meta text-muted-foreground">
    Read outside text: {label}. Every change now asks first.
  </p>
);
