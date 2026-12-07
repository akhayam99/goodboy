type Props = {
  readonly label: string;
};

export const FoldedTabPill = ({ label }: Props) => (
  <span
    data-folded-tab=""
    className="hidden h-5 shrink-0 items-center rounded-sm bg-selected px-2 text-meta text-muted-foreground group-data-[head-fold=folded]/head:inline-flex"
  >
    {label}
  </span>
);
