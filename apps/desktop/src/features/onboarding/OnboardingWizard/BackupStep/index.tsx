import { useEffect, useState } from 'react';
import { Button, FormActions } from '@goodboy/ui';
import type { ConfigBundleImportResult } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { ImportPreviewSection } from '../../../backup/ImportPreviewSection';
import { LaunchStep } from '../LaunchStep';
import { BackupAccounts } from './BackupAccounts';
import { lostAccountsOf } from './lostAccountsOf';

type DoneParams = {
  readonly result: ConfigBundleImportResult | null;
};

type Props = {
  readonly onDone: (params: DoneParams) => void;
};

export const BackupStep = ({ onDone }: Props) => {
  const preview = useAppStore((state) => state.backupImportPreview);
  const targets = useAppStore((state) => state.backupImportWorkspaceTargets);
  const hasConsent = useAppStore((state) => state.hasBackupImportWildcardConsent);
  const phase = useAppStore((state) => state.backupImportPhase);
  const chooseParent = useAppStore((state) => state.chooseBackupImportProjectParent);
  const setTarget = useAppStore((state) => state.setBackupImportWorkspaceTarget);
  const setConsent = useAppStore((state) => state.setBackupImportWildcardConsent);
  const applyImport = useAppStore((state) => state.applyBackupImport);
  const resetImport = useAppStore((state) => state.resetBackupImport);
  const loadIntegrations = useAppStore((state) => state.loadIntegrations);
  const checkTools = useAppStore((state) => state.checkTools);
  const accountCount = useAppStore((state) => lostAccountsOf({ state }).length);
  const [isBack, setIsBack] = useState(false);

  useEffect(() => () => resetImport(), [resetImport]);

  const isApplying = phase === 'applying';
  const isConsentMissing =
    preview !== null && preview.allowRules.some((rule) => rule.isWildcard) && !hasConsent;

  const finish = (): void => onDone({ result: useAppStore.getState().backupImportResult });

  const apply = async (): Promise<void> => {
    if (!(await applyImport())) {
      return;
    }
    const { workspaces } = useAppStore.getState();
    await Promise.allSettled(workspaces.map(({ id }) => loadIntegrations(id)));
    void Promise.allSettled(
      workspaces.map(({ id }) => checkTools({ workspaceId: id, isForced: true })),
    );
    if (lostAccountsOf({ state: useAppStore.getState() }).length === 0) {
      finish();
      return;
    }
    setIsBack(true);
  };

  if (isBack) {
    return (
      <LaunchStep
        ordinal={1}
        status="current"
        title={`Your setup is back. ${accountCount === 1 ? 'One account needs you' : `${accountCount} accounts need you`}`}
        help="A backup holds no keys, so each account connects again."
      >
        <BackupAccounts onDone={finish} />
      </LaunchStep>
    );
  }
  if (preview === null) {
    return <LaunchStep ordinal={1} status="working" title="Reading your backup" />;
  }
  return (
    <LaunchStep ordinal={1} status="current" title="This is in your backup">
      <div className="flex min-w-0 flex-col gap-default">
        <ImportPreviewSection
          preview={preview}
          workspaceTargets={targets}
          onWorkspaceTargetChange={(params) => void setTarget(params)}
          onChooseProjectParent={() => void chooseParent()}
          hasWildcardConsent={hasConsent}
          onWildcardConsentChange={setConsent}
          disabled={isApplying}
        />
        <FormActions>
          <Button variant="quiet" disabled={isApplying} onClick={finish}>
            Cancel
          </Button>
          <Button
            isBusy={isApplying}
            busyLabel="Importing"
            disabled={isConsentMissing || phase === 'previewing'}
            onClick={() => void apply()}
            data-launch-primary=""
          >
            Import the backup
          </Button>
        </FormActions>
      </div>
    </LaunchStep>
  );
};
