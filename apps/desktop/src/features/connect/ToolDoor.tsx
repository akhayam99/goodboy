import type { WorkspaceId } from '@goodboy/types';
import type { IntegrationGlyphProvider } from '../../shared/components/IntegrationGlyph';
import type { GithubRight } from '../integrations/github/signIn';
import type { SlackAct } from '../integrations/slack/slackRefusalTypes';
import type { ConnectNeed } from './connectNeed';
import { connectNeedOf } from './connectNeedOf';
import { ConnectTool } from './ConnectTool';
import { GithubConnect } from './tools/GithubConnect';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly tool: IntegrationGlyphProvider;
  readonly need?: ConnectNeed;
  readonly right?: GithubRight | null;
  readonly act?: SlackAct;
  readonly onDone: () => void;
  readonly onClose: () => void;
};

export const ToolDoor = ({
  workspaceId,
  tool,
  need = connectNeedOf({ tool }),
  right = null,
  act = 'reply',
  onDone,
  onClose,
}: Props) =>
  tool === 'github' ? (
    <GithubConnect
      workspaceId={workspaceId}
      repo={null}
      right={right}
      why={null}
      hasHead
      isFlat={false}
      shouldTakeFocus
      shouldAskAtOnce
      onDone={onDone}
      onClose={onClose}
    />
  ) : (
    <ConnectTool
      workspaceId={workspaceId}
      tool={tool}
      need={need}
      act={act}
      onDone={onDone}
      onClose={onClose}
    />
  );
