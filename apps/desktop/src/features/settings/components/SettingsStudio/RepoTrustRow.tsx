import { useState } from 'react';
import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import { decideRepoTrust } from '../../../repoTrust/decideRepoTrust';
import type { RepoTrustRowData } from '../../hooks/useRepoTrustRows';
import { capitalized } from '../../../../shared/utils/capitalized';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { repoTrustFoundOf } from '../../../repoTrust/repoTrustFoundOf';
import { repoTrustLineOf } from '../../../repoTrust/repoTrustLineOf';
import { SettingRow } from './SettingRow';

const MAX_FILES = 5;

type Props = {
  readonly row: RepoTrustRowData;
  readonly onDecided: () => Promise<void>;
};

type DecideParams = {
  readonly isTrusted: boolean;
};

export const RepoTrustRow = ({ row, onDecided }: Props) => {
  const [isBusy, setIsBusy] = useState(false);
  const [isLooking, setIsLooking] = useState(false);
  const reportError = useAppStore((state) => state.reportError);
  const { inspection, project } = row;
  const decide = async ({ isTrusted }: DecideParams): Promise<boolean> => {
    setIsBusy(true);
    try {
      await decideRepoTrust({ inspection, isTrusted });
      setIsLooking(false);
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
  const more = inspection.files.length - MAX_FILES;
  const files = (
    <>
      <span className="font-mono">{inspection.files.slice(0, MAX_FILES).join(', ')}</span>
      {more > 0 ? ` and ${more} more` : ''}
    </>
  );
  const line = capitalized({ text: repoTrustLineOf({ state: inspection.state }) });
  return (
    <SettingRow
      label={project.name}
      help={
        isLooking ? (
          <>
            It holds {repoTrustFoundOf({ files: inspection.files })}. Trust loads all of it and lets
            new folders set themselves up. {files}
          </>
        ) : (
          <>
            <span>{line}</span> {files}
          </>
        )
      }
    >
      {inspection.state === 'fork' ? null : isTrusted ? (
        <Button
          size="sm"
          {...actionButtonLookOf({ verb: 'Stop trusting', variant: 'ghost' })}
          isBusy={isBusy}
          onClick={() => void decide({ isTrusted: false })}
        >
          Stop trusting
        </Button>
      ) : isLooking ? (
        <span className="flex items-center gap-tight">
          <Button variant="ghost" size="sm" onClick={() => setIsLooking(false)}>
            Cancel
          </Button>
          <Button size="sm" isBusy={isBusy} onClick={() => void decide({ isTrusted: true })}>
            {`Trust ${project.name}`}
          </Button>
        </span>
      ) : (
        <Button variant="secondary" size="sm" onClick={() => setIsLooking(true)}>
          Look and trust
        </Button>
      )}
    </SettingRow>
  );
};
