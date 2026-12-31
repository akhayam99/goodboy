import { SlackFixButton } from '../../../integrations/slack/SlackFixButton';
import type { SlackMendParams } from '../../../integrations/slack/slackRefusalTypes';

type Props = {
  readonly line: string | null;
  readonly isCalm: boolean;
  readonly onMend: (params: SlackMendParams) => void;
  readonly onOpen: () => Promise<void>;
};

export const TeamReplyLocked = ({ line, isCalm, onMend, onOpen }: Props) => (
  <div className="flex min-w-0 flex-wrap items-center gap-tight p-tight">
    <span className="min-w-0 px-1 text-ui text-muted-foreground">{line}</span>
    <SlackFixButton
      fix="let-it-reply"
      variant={isCalm ? 'secondary' : 'primary'}
      onMend={onMend}
      onOpen={onOpen}
    />
  </div>
);
