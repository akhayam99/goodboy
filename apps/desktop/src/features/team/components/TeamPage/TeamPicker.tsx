import type { SlackIntegrationBinding, WorkspaceId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { SlackChannels } from '../../../integrations/slack/SlackSettings/SlackChannels';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly slack: SlackIntegrationBinding;
  readonly onPicked: () => void;
};

export const TeamPicker = ({ workspaceId, slack, onPicked }: Props) => (
  <div className="flex min-w-0 max-w-120 flex-col gap-default">
    <h2 className="text-heading text-foreground">Pick the channels you want to read</h2>
    <SlackChannels workspaceId={workspaceId} slack={slack} />
    <div className="flex">
      <Button disabled={slack.config.followedChannels.length === 0} onClick={onPicked}>
        Read these channels
      </Button>
    </div>
  </div>
);
