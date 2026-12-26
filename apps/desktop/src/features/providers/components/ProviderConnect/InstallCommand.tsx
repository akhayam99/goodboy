import { Button, CopyButton, TruncatedText } from '@goodboy/ui';

type Props = {
  readonly command: string;
  readonly label: string;
  readonly actionLabel: string;
  readonly onRun: () => void;
};

export const InstallCommand = ({ command, label, actionLabel, onRun }: Props) => (
  <div className="flex min-w-0 flex-wrap items-center gap-tight">
    <span className="flex min-w-60 flex-1 items-center gap-1 rounded-md bg-fill pr-1 pl-3">
      <TruncatedText as="code" className="min-w-0 flex-1 py-1 text-code text-foreground">
        {command}
      </TruncatedText>
      <CopyButton value={command} presentation="icon" label="Copy the command" />
    </span>
    <Button size="sm" aria-label={`${actionLabel} ${label}`} onClick={onRun}>
      {actionLabel}
    </Button>
  </div>
);
