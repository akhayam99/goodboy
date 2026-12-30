import { useState, type ReactNode } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { Button, Notice } from '@goodboy/ui';
import type { IntegrationGlyphProvider } from '../../shared/components/IntegrationGlyph';
import type { GithubRight } from '../integrations/github/signIn';
import type { SlackAct } from '../integrations/slack/slackRefusalTypes';
import type { ConnectNeed } from './connectNeed';
import { ToolDoor } from './ToolDoor';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly tool: IntegrationGlyphProvider;
  readonly need: ConnectNeed;
  readonly right?: GithubRight | null;
  readonly act?: SlackAct;
  readonly title: string;
  readonly body: string | null;
  readonly detail?: string | null;
  readonly openLabel: string;
  readonly actions?: ReactNode;
  readonly onOpen?: () => void;
  readonly onDone: () => void;
  readonly onCancel?: () => void;
};

export const AccessNotice = ({
  workspaceId,
  tool,
  need,
  right = null,
  act = 'reply',
  title,
  body,
  detail = null,
  openLabel,
  actions = null,
  onOpen,
  onDone,
  onCancel = onDone,
}: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const open = () => {
    setIsOpen(true);
    onOpen?.();
  };
  const finish = () => {
    setIsOpen(false);
    onDone();
  };
  const cancel = () => {
    setIsOpen(false);
    onCancel();
  };
  if (isOpen) {
    return (
      <ToolDoor
        workspaceId={workspaceId}
        tool={tool}
        need={need}
        right={right}
        act={act}
        onDone={finish}
        onClose={cancel}
      />
    );
  }
  return (
    <Notice
      tone="warning"
      placement="inline"
      role="status"
      title={title}
      body={body}
      detail={detail}
      actions={
        <>
          <Button variant="secondary" size="sm" onClick={open}>
            {openLabel}
          </Button>
          {actions}
        </>
      }
    />
  );
};
