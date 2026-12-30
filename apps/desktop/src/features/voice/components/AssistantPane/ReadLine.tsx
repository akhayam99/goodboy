type Props = {
  readonly line: string;
};

export const ReadLine = ({ line }: Props) => (
  <p data-assistant-read="" className="min-w-0 text-meta text-muted-foreground">
    {line}
  </p>
);
