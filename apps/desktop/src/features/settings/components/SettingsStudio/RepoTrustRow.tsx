import { useState } from 'react';
import { Button, Notice } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import { decideRepoTrust } from '../../../repoTrust/decideRepoTrust';
import type { RepoTrustRowData } from '../../hooks/useRepoTrustRows';
import { repoTrustLineOf } from '../../../repoTrust/repoTrustLineOf';

type Props = {
  readonly row: RepoTrustRowData;
  readonly onDecided: () => Promise<void>;
};

type DecideParams = {
  readonly isTrusted: boolean;
};

export const RepoTrustRow = ({ row, onDecided }: Props) => {
  const [isBusy, setIsBusy] = useState(false);
  const reportError = useAppStore((state) => state.reportError);
  const { inspection, project } = row;
  const decide = async ({ isTrusted }: DecideParams): Promise<boolean> => {
    setIsBusy(true);
    try {
      await decideRepoTrust({ inspection, isTrusted });
      await onDecided();
      return true;
    } catch (error) {
      void reportError({
        title: isTrusted ? "Couldn't trust this config" : "Couldn't stop trusting this config",
        error,
        recovery: NOTHING_CHANGED,
        retry: () => decide({ isTrusted }),
      });
      return false;
    } finally {
      setIsBusy(false);
    }
  };
  const isTrusted = inspection.state === 'trusted';
  return (
    <Notice
      tone={isTrusted ? 'success' : 'warning'}
      placement="inline"
      title={`${project.name}: ${repoTrustLineOf({ state: inspection.state })}`}
      body={<span className="font-mono text-meta">{inspection.files.join(', ')}</span>}
      actions={
        inspection.state === 'fork' ? null : (
          <Button
            variant={isTrusted ? 'ghost' : 'secondary'}
            size="sm"
            disabled={isBusy}
            onClick={() => void decide({ isTrusted: !isTrusted })}
          >
            {isTrusted ? 'Stop trusting' : 'Trust this config'}
          </Button>
        )
      }
    />
  );
};
