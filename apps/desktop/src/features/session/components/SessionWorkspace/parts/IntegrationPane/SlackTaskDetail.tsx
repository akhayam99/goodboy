import type { SessionExternalTask, WorkspaceId } from '@goodboy/types';
import { EmptyState, PaneShell } from '@goodboy/ui';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../../../shared/components/conceptIcons';
import { SlackThreadDetail } from '../../../../../integrations/slack/SlackThreadDetail';
import { parseSlackThreadExternalId } from '../../../../../integrations/slack/threadFormulas';
import { TEAM_TALK } from '../../../../../team/rows/TEAM_TALK';
import { OpenInTeamButton } from './OpenInTeamButton';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly task: SessionExternalTask;
};

export const SlackTaskDetail = ({ workspaceId, task }: Props) => {
  const parsed = parseSlackThreadExternalId({ externalId: task.externalId });

  if (parsed == null) {
    return (
      <PaneShell
        scroll="body"
        title={task.title}
        meta={<span className="font-mono">{task.identifier}</span>}
      >
        <EmptyState
          size="section"
          icon={CONCEPT_ICONS.slack}
          tone={CONCEPT_TONE.slack}
          title="This link no longer points at a thread"
          description="Remove the link and paste the Slack permalink again."
        />
      </PaneShell>
    );
  }

  if (parsed.threadTs === TEAM_TALK) {
    return (
      <PaneShell scroll="body" title={task.title}>
        <EmptyState
          size="section"
          icon={CONCEPT_ICONS.slack}
          tone={CONCEPT_TONE.slack}
          title="These messages open in Team"
          action={<OpenInTeamButton thread={parsed} />}
        />
      </PaneShell>
    );
  }

  return (
    <SlackThreadDetail
      workspaceId={workspaceId}
      channelId={parsed.channelId}
      threadTs={parsed.threadTs}
      fallbackChannelName={task.identifier.replace(/^#/, '')}
      isTalk={!task.identifier.startsWith('#')}
      fallbackMessage={null}
      fallbackUrl={task.url}
      frame={{
        primary: <OpenInTeamButton thread={parsed} />,
        sessionVerbs: [],
        onRefresh: null,
        onClose: null,
      }}
    />
  );
};
