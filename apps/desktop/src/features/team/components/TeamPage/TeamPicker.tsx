import type { SlackIntegrationBinding, WorkspaceId } from '@goodboy/types';
import { SlackChannelPicker } from '../../../integrations/slack/connect/SlackChannelPicker';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly slack: SlackIntegrationBinding;
  readonly onPicked: () => void;
};

export const TeamPicker = ({ workspaceId, slack, onPicked }: Props) => (
  <div className="flex min-w-0 max-w-120 flex-col gap-default">
    <h2 className="text-heading text-foreground">Pick the channels you want to read</h2>
    <SlackChannelPicker workspaceId={workspaceId} slack={slack} onPicked={onPicked} />
  </div>
);
