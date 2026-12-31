import { Button, Input, Switch } from '@goodboy/ui';
import type { SlackIntegrationBinding, WorkspaceId } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import { SettingRow } from '../../../settings/settingRow';
import { openWorkspacePage } from '../../../workspace/openWorkspacePage';
import { SlackSaveError } from './SlackSaveError';
import { useSlackConfigSave } from './useSlackConfigSave';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly slack: SlackIntegrationBinding;
};

export const SlackSignature = ({ workspaceId, slack }: Props) => {
  const slackSave = useSlackConfigSave({ workspaceId });
  const config = slack.config;

  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <Switch
        label="Add a note under messages an agent writes"
        checked={config.signature.agents}
        onChange={(isChecked) =>
          slackSave.save({
            update: ({ config: latest }) => ({
              ...latest,
              signature: { ...latest.signature, agents: isChecked },
            }),
          })
        }
      />
      <Input
        aria-label="Agent message signature"
        value={config.signature.text}
        disabled={!config.signature.agents}
        onChange={(event) => {
          const text = event.target.value;
          slackSave.save({
            update: ({ config: latest }) => ({
              ...latest,
              signature: { ...latest.signature, text },
            }),
          });
        }}
      />
      <SlackSaveError save={slackSave} />
      <div className="flex min-w-0 flex-col gap-1 rounded-lg bg-subtle p-default">
        <span className="text-body text-foreground">I checked the refund split.</span>
        {config.signature.agents && config.signature.text.trim() !== '' ? (
          <span className="text-meta text-faint-foreground">{config.signature.text}</span>
        ) : null}
      </div>
      <SettingRow label="Replies you draft in Team" isPageWide>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => openWorkspacePage({ section: 'review-replies', row: 'attribution' })}
        >
          {`Open ${NAMES.signReplies}`}
        </Button>
      </SettingRow>
    </div>
  );
};
