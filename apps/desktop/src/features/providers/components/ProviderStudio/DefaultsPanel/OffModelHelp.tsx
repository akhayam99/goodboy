import { Button } from '@goodboy/ui';

type Props = {
  readonly isBusy?: boolean;
  readonly onReset: () => void;
};

export const OffModelHelp = ({ isBusy = false, onReset }: Props) => (
  <span className="flex flex-wrap items-center gap-tight">
    Off, still used here.
    <Button size="xs" variant="ghost" isBusy={isBusy} onClick={onReset}>
      Back to Auto
    </Button>
  </span>
);
