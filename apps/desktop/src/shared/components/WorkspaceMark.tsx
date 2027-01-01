type Props = {
  readonly name: string;
};

export const WorkspaceMark = ({ name }: Props) => (
  <span className="text-meta text-faint-foreground">{`for ${name}`}</span>
);
