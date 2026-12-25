type Step = Readonly<{
  title: string;
  note: string | null;
}>;

type Props = {
  readonly steps: ReadonlyArray<Step>;
};

export const DecisionSteps = ({ steps }: Props) => (
  <ol className="flex min-w-0 flex-col gap-1 text-ui">
    {steps.map((step, index) => (
      <li key={`${index}-${step.title}`} className="flex min-w-0 items-baseline gap-tight py-0.5">
        <span aria-hidden className="w-4 shrink-0 text-meta tabular-nums text-faint-foreground">
          {index + 1}
        </span>
        <span className="min-w-0 wrap-anywhere text-foreground">
          {step.title}
          {step.note === null ? null : (
            <span className="text-meta text-faint-foreground">{` ${step.note}`}</span>
          )}
        </span>
      </li>
    ))}
  </ol>
);
