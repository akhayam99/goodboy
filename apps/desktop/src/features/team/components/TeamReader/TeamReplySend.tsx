import { Button } from '@goodboy/ui';
import { SlackFixButton } from '../../../integrations/slack/SlackFixButton';
import type { SlackFix, SlackMendParams } from '../../../integrations/slack/slackRefusalTypes';

type Props = {
  readonly label: string;
  readonly fix: SlackFix | null;
  readonly canSend: boolean;
  readonly canSendAgain: boolean;
  readonly isBusy: boolean;
  readonly isCalm: boolean;
  readonly onSend: () => void;
  readonly onMend: (params: SlackMendParams) => void;
  readonly onOpen: () => Promise<void>;
};

export const TeamReplySend = ({
  label,
  fix,
  canSend,
  canSendAgain,
  isBusy,
  isCalm,
  onSend,
  onMend,
  onOpen,
}: Props) => {
  const isMendFirst = fix === 'let-it-reply';
  return (
    <>
      {isMendFirst ? null : (
        <Button
          size="sm"
          variant={canSendAgain && !isCalm ? 'primary' : 'secondary'}
          className="min-w-0 max-w-full"
          isBusy={isBusy}
          busyLabel="Sending"
          disabled={!canSend}
          onClick={onSend}
        >
          <span className="min-w-0 truncate">{label}</span>
        </Button>
      )}
      {fix === null ? null : (
        <SlackFixButton
          fix={fix}
          variant={isCalm || (canSendAgain && !isMendFirst) ? 'secondary' : 'primary'}
          onMend={onMend}
          onOpen={onOpen}
        />
      )}
    </>
  );
};
