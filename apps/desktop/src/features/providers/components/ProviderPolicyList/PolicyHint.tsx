type Props = {
  readonly dragNote: string | null;
};

export const PolicyHint = ({ dragNote }: Props) => (
  <p className="min-w-0 flex-1 text-meta text-foreground">{dragNote}</p>
);
