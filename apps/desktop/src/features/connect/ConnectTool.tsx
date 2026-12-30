import type { ComponentType } from 'react';
import type { WorkspaceId, WorkspaceIntegrationProvider } from '@goodboy/types';
import type { SlackAct } from '../integrations/slack/slackRefusalTypes';
import { SlackConnect } from './tools/SlackConnect';
import { connectNeedOf } from './connectNeedOf';
import type { ConnectNeed } from './connectNeed';
import type { ToolConnectProps } from './toolConnectProps';
import { BitbucketConnect } from './tools/BitbucketConnect';
import { GitlabConnect } from './tools/GitlabConnect';
import { JiraConnect } from './tools/JiraConnect';
import { LinearConnect } from './tools/LinearConnect';
import { SentryConnect } from './tools/SentryConnect';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly tool: WorkspaceIntegrationProvider;
  readonly need?: ConnectNeed;
  readonly act?: SlackAct;
  readonly why?: string | null;
  readonly hasHead?: boolean;
  readonly isFlat?: boolean;
  readonly shouldTakeFocus?: boolean;
  readonly onDone: () => void;
  readonly onClose?: (() => void) | null;
};

const CONNECTORS = {
  bitbucket: BitbucketConnect,
  gitlab: GitlabConnect,
  jira: JiraConnect,
  linear: LinearConnect,
  sentry: SentryConnect,
  slack: SlackConnect,
} as const satisfies Readonly<
  Record<WorkspaceIntegrationProvider, ComponentType<ToolConnectProps>>
>;

export const ConnectTool = ({
  workspaceId,
  tool,
  need = connectNeedOf({ tool }),
  act = 'reply',
  why = null,
  hasHead = true,
  isFlat = false,
  onClose = null,
  shouldTakeFocus = onClose !== null,
  onDone,
}: Props) => {
  const Connector = CONNECTORS[tool];
  return (
    <Connector
      key={`${workspaceId}:${tool}`}
      workspaceId={workspaceId}
      need={need}
      act={act}
      why={why}
      hasHead={hasHead}
      isFlat={isFlat}
      shouldTakeFocus={shouldTakeFocus}
      onDone={onDone}
      onClose={onClose}
    />
  );
};
