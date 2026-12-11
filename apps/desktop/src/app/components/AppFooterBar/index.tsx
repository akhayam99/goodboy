type Props = {
  readonly onToolbarSlot?: (element: HTMLElement | null) => void;
};

export const AppFooterBar = ({ onToolbarSlot }: Props) => (
  <div
    data-footer-bar=""
    className="@container/footer flex h-9 shrink-0 items-center justify-end gap-tight px-2"
  >
    <div ref={onToolbarSlot} data-footer-tools="" className="flex shrink-0 items-center" />
  </div>
);
