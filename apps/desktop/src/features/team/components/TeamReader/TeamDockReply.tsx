import { Button } from '@goodboy/ui';
import type { Ref } from 'react';
import { SlackFixButton } from '../../../integrations/slack/SlackFixButton';
import type { SlackMendParams } from '../../../integrations/slack/slackRefusalTypes';

type Props = {
  readonly keyLimit: string | null;
  readonly variant: 'primary' | 'secondary';
  readonly ref: Ref<HTMLButtonElement>;
  readonly onReply: () => void;
  readonly onMend: (params: SlackMendParams) => void;
  readonly onOpen: () => Promise<void>;
};

export const TeamDockReply = ({ keyLimit, variant, ref, onReply, onMend, onOpen }: Props) => {
  if (keyLimit === null) {
    return (
      <Button ref={ref} size="sm" variant={variant} onClick={onReply}>
        Reply
      </Button>
    );
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
      <span className="min-w-0 text-meta text-muted-foreground">{keyLimit}</span>
      <SlackFixButton
        ref={ref}
        fix="let-it-reply"
        variant={variant}
        onMend={onMend}
        onOpen={onOpen}
      />
    </div>
  );
};
