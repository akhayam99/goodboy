import type { WorkspaceId } from '@goodboy/types';
import { useState } from 'react';
import { AccessNotice } from '../../connect/AccessNotice';
import { SLACK_FIX_LABELS } from './SLACK_FIX_LABELS';
import { slackActOfFix } from './slackActOfFix';
import { slackKeyFixOf } from './slackKeyFixOf';
import type { SlackRefusal } from './slackRefusalTypes';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly refusal: SlackRefusal | null;
  readonly hasTried: boolean;
  readonly onDone: () => void;
};

export const SlackKeyNotice = ({ workspaceId, refusal, hasTried, onDone }: Props) => {
  const [opened, setOpened] = useState<SlackRefusal | null>(null);
  const shown = opened ?? refusal;
  const fix = slackKeyFixOf({ refusal: shown });
  if (shown === null || fix === null) {
    return null;
  }
  return (
    <AccessNotice
      workspaceId={workspaceId}
      tool="slack"
      need="write"
      act={slackActOfFix({ fix })}
      title={shown.text}
      body={hasTried ? 'Nothing was sent just now.' : null}
      openLabel={SLACK_FIX_LABELS[fix]}
      onOpen={() => setOpened(shown)}
      onCancel={() => setOpened(null)}
      onDone={() => {
        setOpened(null);
        onDone();
      }}
    />
  );
};
