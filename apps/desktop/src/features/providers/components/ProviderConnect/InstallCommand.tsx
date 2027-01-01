import { Button, CopyButton } from '@goodboy/ui';

type Props = {
  readonly command: string;
  readonly label: string;
  readonly actionLabel: string;
  readonly variant?: 'primary' | 'secondary';
  readonly onRun: () => void;
};

export const InstallCommand = ({
  command,
  label,
  actionLabel,
  variant = 'primary',
  onRun,
}: Props) => (
  <div className="flex min-w-0 flex-wrap items-center gap-tight">
    <span className="flex min-w-60 flex-1 items-center gap-1 rounded-md bg-fill pr-1 pl-3">
      <code className="min-w-0 flex-1 whitespace-pre-wrap wrap-anywhere py-1 text-code text-foreground">
        {command}
      </code>
      <CopyButton value={command} presentation="icon" label="Copy the command" />
    </span>
    <Button size="sm" variant={variant} aria-label={`${actionLabel} ${label}`} onClick={onRun}>
      {actionLabel}
    </Button>
  </div>
);
