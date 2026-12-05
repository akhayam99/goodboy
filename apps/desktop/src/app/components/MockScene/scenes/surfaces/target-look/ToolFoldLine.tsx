import { ICON_SIZE } from '@goodboy/ui';
import { ChevronRight } from '@goodboy/ui/icons';

type Props = {
  readonly label: string;
};

export const ToolFoldLine = ({ label }: Props) => (
  <button
    type="button"
    className="flex w-fit items-center gap-1 text-ui text-muted-foreground hover:text-foreground"
  >
    <ChevronRight size={ICON_SIZE.row} aria-hidden />
    {label}
  </button>
);
