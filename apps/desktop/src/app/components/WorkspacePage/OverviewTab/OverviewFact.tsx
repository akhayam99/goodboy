type Props = {
  readonly label: string;
  readonly value: string;
};

export const OverviewFact = ({ label, value }: Props) => (
  <div className="flex flex-col">
    <dt className="text-meta text-muted-foreground">{label}</dt>
    <dd className="text-body text-foreground">{value}</dd>
  </div>
);
