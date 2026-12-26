import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { Check } from '@goodboy/ui/icons';
import { IntegrationGlyph } from '../../../../shared/components/IntegrationGlyph';
import { integrationLabel } from '../../../../shared/utils/integrationLabel';
import { useAppStore } from '../../../../store';
import { ConnectTool } from '../../../connect/ConnectTool';
import { toolAccountOf } from '../../../connections/model/toolAccountOf';
import { lostAccountsOf } from './lostAccountsOf';

type Props = {
  readonly onDone: () => void;
};

export const BackupAccounts = ({ onDone }: Props) => {
  const known = useAppStore(
    useShallow((state) => ({
      workspaces: state.workspaces,
      workspaceIntegrations: state.workspaceIntegrations,
      integrationKeyChecks: state.integrationKeyChecks,
    })),
  );
  const checkTools = useAppStore((state) => state.checkTools);
  const [openId, setOpenId] = useState<string | null>(null);
  const accounts = useMemo(() => lostAccountsOf({ state: known }), [known]);
  const firstLeft = accounts.find((account) => !account.isBack)?.binding.id ?? null;
  return (
    <div className="flex min-w-0 flex-col gap-default">
      <ul aria-label="Accounts of the backup" className="flex min-w-0 flex-col gap-0.5">
        {accounts.map(({ workspaceId, workspaceName, binding, isBack }) => {
          const label = integrationLabel({ provider: binding.provider });
          const isOpen = openId === binding.id;
          return (
            <li key={binding.id} className="flex min-w-0 flex-col gap-tight">
              <div className="flex min-h-12 min-w-0 items-center gap-tight">
                <span aria-hidden className="flex w-5 shrink-0 justify-center">
                  <IntegrationGlyph provider={binding.provider} size={ICON_SIZE.hero} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-ui text-foreground">{label}</span>
                  <span className="truncate text-meta text-muted-foreground">
                    {`${isBack ? '' : 'Was '}${toolAccountOf({ binding }).who}, in ${workspaceName}`}
                  </span>
                </span>
                {isBack ? (
                  <span className="flex items-center gap-1 text-meta text-muted-foreground">
                    <Check size={ICON_SIZE.row} aria-hidden className="text-success" />
                    Ready
                  </span>
                ) : isOpen ? null : (
                  <Button
                    size="sm"
                    variant={binding.id === firstLeft && openId === null ? 'primary' : 'secondary'}
                    aria-label={`Connect ${label}`}
                    onClick={() => setOpenId(binding.id)}
                  >
                    Connect
                  </Button>
                )}
              </div>
              {isOpen ? (
                <ConnectTool
                  workspaceId={workspaceId}
                  tool={binding.provider}
                  hasHead={false}
                  onDone={() => {
                    setOpenId(null);
                    void checkTools({ workspaceId, isForced: true });
                  }}
                  onClose={() => setOpenId(null)}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="flex justify-end">
        <Button
          size="sm"
          variant={firstLeft === null ? 'primary' : 'quiet'}
          onClick={onDone}
          {...(firstLeft === null && { 'data-launch-primary': '' })}
        >
          {firstLeft === null ? 'Go on' : 'Do the rest later'}
        </Button>
      </div>
    </div>
  );
};
