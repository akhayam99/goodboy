import { useState, type ReactNode } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { Button, Notice } from '@goodboy/ui';
import type { IntegrationGlyphProvider } from '../../shared/components/IntegrationGlyph';
import type { GithubRight } from '../integrations/github/signIn';
import type { ConnectNeed } from './connectNeed';
import { ToolDoor } from './ToolDoor';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly tool: IntegrationGlyphProvider;
  readonly need: ConnectNeed;
  readonly right?: GithubRight | null;
  readonly title: string;
  readonly body: string;
  readonly detail?: string | null;
  readonly openLabel: string;
  readonly actions?: ReactNode;
  readonly onDone: () => void;
};

export const AccessNotice = ({
  workspaceId,
  tool,
  need,
  right = null,
  title,
  body,
  detail = null,
  openLabel,
  actions = null,
  onDone,
}: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => {
    setIsOpen(false);
    onDone();
  };
  if (isOpen) {
    return (
      <ToolDoor
        workspaceId={workspaceId}
        tool={tool}
        need={need}
        right={right}
        onDone={close}
        onClose={close}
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
          <Button variant="secondary" size="sm" onClick={() => setIsOpen(true)}>
            {openLabel}
          </Button>
          {actions}
        </>
      }
    />
  );
};
