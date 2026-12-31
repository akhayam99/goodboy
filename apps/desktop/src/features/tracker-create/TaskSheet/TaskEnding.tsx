type Props = {
  readonly lines: ReadonlyArray<string>;
};

export const TaskEnding = ({ lines }: Props) =>
  lines.length === 0 ? null : (
    <div className="flex min-w-0 flex-col gap-1 px-0.5 text-meta text-muted-foreground">
      {lines.map((line) => (
        <span key={line} className="min-w-0 break-words">
          {line}
        </span>
      ))}
    </div>
  );
