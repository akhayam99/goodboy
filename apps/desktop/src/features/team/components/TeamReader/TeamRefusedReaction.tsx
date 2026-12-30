import { SlackFixButton } from '../../../integrations/slack/SlackFixButton';
import type { SlackMendParams, SlackRefusal } from '../../../integrations/slack/slackRefusalTypes';

type Props = {
  readonly refusal: SlackRefusal | null;
  readonly onMend: (params: SlackMendParams) => void;
  readonly onOpen: () => Promise<void>;
};

export const TeamRefusedReaction = ({ refusal, onMend, onOpen }: Props) => {
  if (refusal === null || refusal.fix === null) {
    return null;
  }
  return (
    <div role="status" className="flex min-w-0 flex-wrap items-center gap-tight">
      <span className="min-w-0 grow text-meta text-danger">{refusal.text}</span>
      <SlackFixButton fix={refusal.fix} variant="secondary" onMend={onMend} onOpen={onOpen} />
    </div>
  );
};
