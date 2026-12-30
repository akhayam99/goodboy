import type { WorkspaceId } from '@goodboy/types';
import { AccessNotice } from '../../connect/AccessNotice';
import { SLACK_FIX_LABELS } from './SLACK_FIX_LABELS';
import { slackKeyFixOf } from './slackKeyFixOf';
import type { SlackRefusal } from './slackRefusalTypes';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly refusal: SlackRefusal | null;
  readonly onDone: () => void;
};

export const SlackKeyNotice = ({ workspaceId, refusal, onDone }: Props) => {
  const fix = slackKeyFixOf({ refusal });
  if (refusal === null || fix === null) {
    return null;
  }
  return (
    <AccessNotice
      workspaceId={workspaceId}
      tool="slack"
      need="write"
      title={refusal.text}
      body="Nothing was sent just now."
      openLabel={SLACK_FIX_LABELS[fix]}
      onDone={onDone}
    />
  );
};
