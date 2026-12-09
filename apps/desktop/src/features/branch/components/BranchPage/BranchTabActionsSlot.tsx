type Props = {
  readonly onSlot: (node: HTMLElement | null) => void;
};

export const BranchTabActionsSlot = ({ onSlot }: Props) => (
  <div
    ref={onSlot}
    data-slot="branch-tab-actions"
    data-head-folds=""
    className="flex min-h-9 min-w-0 shrink-0 flex-wrap items-center gap-tight empty:hidden"
  />
);
