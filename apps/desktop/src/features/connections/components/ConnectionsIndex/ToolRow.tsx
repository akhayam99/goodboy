import { useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { integrationLabel } from '../../../../shared/utils/integrationLabel';
import { useAppStore } from '../../../../store';
import { selectToolKeyCheck } from '../../../../store/slices/integrations/selectToolKeyCheck';
import { toolBindingOf } from '../../../../store/slices/integrations/toolBindingOf';
import { ConnectTool } from '../../../connect/ConnectTool';
import type { ConnectionToolId } from '../../model/connectionState';
import { connectionStateOf } from '../../model/connectionStateOf';
import { toolAccountOf } from '../../model/toolAccountOf';
import { toolEndsAtOf } from '../../model/toolEndsAtOf';
import { openConnection } from '../../openConnection';
import { AccountListRow } from './AccountListRow';
import { ToolGlyph } from './ToolGlyph';

type Props = {
  readonly tool: ConnectionToolId;
  readonly workspaceId: WorkspaceId;
  readonly nowMs: number;
};

const GITHUB_FALLBACK = 'Signed in with the GitHub CLI';

export const ToolRow = ({ tool, workspaceId, nowMs }: Props) => {
  const [isRenewing, setIsRenewing] = useState(false);
  const binding = useAppStore((state) =>
    tool === 'github' ? null : toolBindingOf({ state, workspaceId, provider: tool }),
  );
  const githubUser = useAppStore(
    (state) => state.githubWorkspaceStatus[workspaceId]?.user ?? state.githubStatus?.user ?? null,
  );
  const keyCheck = useAppStore((state) => selectToolKeyCheck({ state, workspaceId, tool }));
  const state = connectionStateOf({
    subject: {
      kind: 'tool',
      isConnected: true,
      hasKey: tool !== 'github',
      keyCheck,
      endsAt: toolEndsAtOf({ binding }),
      nowMs,
    },
  });
  const account = binding === null ? null : toolAccountOf({ binding });
  const label = integrationLabel({ provider: tool });
  const close = () => setIsRenewing(false);

  return (
    <AccountListRow
      id={tool}
      glyph={<ToolGlyph tool={tool} />}
      name={label}
      detail={
        account === null ? (githubUser ?? GITHUB_FALLBACK) : `${account.who} · ${account.where}`
      }
      state={state}
      action={
        isRenewing ? (
          <Button size="sm" variant="ghost" onClick={close}>
            Close
          </Button>
        ) : state.repair === 'renew' ? (
          <Button size="sm" variant="secondary" onClick={() => setIsRenewing(true)}>
            Renew
          </Button>
        ) : null
      }
      under={
        isRenewing && tool !== 'github' ? (
          <ConnectTool
            workspaceId={workspaceId}
            tool={tool}
            hasHead={false}
            onDone={close}
            onClose={close}
          />
        ) : null
      }
      onOpen={() => openConnection({ focus: { kind: 'tool', tool } })}
    />
  );
};
