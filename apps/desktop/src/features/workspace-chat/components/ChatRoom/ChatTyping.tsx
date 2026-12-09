import { StatusDot } from '@goodboy/ui';

type Props = {
  readonly workspaceName: string;
};

export const ChatTyping = ({ workspaceName }: Props) => (
  <p role="status" className="flex items-center gap-tight text-meta text-faint-foreground">
    <StatusDot tone="neutral" size="sm" pulsing role="presentation" />
    {`Reading ${workspaceName}`}
  </p>
);
