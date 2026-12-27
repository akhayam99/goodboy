import type { WorkspaceId } from '@goodboy/types';
import { Button, Dialog, FormActions } from '@goodboy/ui';
import { useSessionImport } from '../../hooks/useSessionImport';
import { SESSION_IMPORT_NAMES } from '../../sessionImportNames';
import { ImportFileStep } from './ImportFileStep';
import { ImportPreview } from './ImportPreview';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly onClose: () => void;
};

const NOT_CLOSABLE = () => undefined;

export const ImportSessionDialog = ({ workspaceId, onClose }: Props) => {
  const { state, chooseFile, cancelReading, pickProject, confirm, openEarlier } = useSessionImport({
    workspaceId,
    onDone: onClose,
  });
  const isImporting = state.step === 'preview' && state.isImporting;
  const hasFailed = state.step === 'preview' && state.error !== null;
  const hasEarlier = state.step === 'preview' && state.earlier.kind === 'found';
  const firstLabel = hasEarlier ? SESSION_IMPORT_NAMES.importAgain : SESSION_IMPORT_NAMES.confirm;
  const confirmLabel = hasFailed ? SESSION_IMPORT_NAMES.retry : firstLabel;

  const cancel = state.step === 'reading' ? cancelReading : onClose;

  return (
    <Dialog
      open
      onClose={isImporting ? NOT_CLOSABLE : onClose}
      title={SESSION_IMPORT_NAMES.open}
      description={SESSION_IMPORT_NAMES.describe}
      size="md"
      headerBordered={false}
    >
      {state.step === 'preview' ? (
        <ImportPreview
          workspaceId={workspaceId}
          conversation={state.conversation}
          earlier={state.earlier}
          projectId={state.projectId}
          isFolderKnown={state.isFolderKnown}
          isDisabled={state.isImporting}
          onPickProject={(projectId) => pickProject({ projectId })}
          onOpenEarlier={openEarlier}
        />
      ) : (
        <ImportFileStep
          percent={state.step === 'reading' ? state.percent : null}
          error={state.step === 'choose' ? state.error : null}
          onChoose={(file) => void chooseFile({ file })}
        />
      )}
      <FormActions error={state.step === 'preview' ? state.error : null}>
        <Button variant="quiet" size="sm" disabled={isImporting} onClick={cancel}>
          {SESSION_IMPORT_NAMES.cancel}
        </Button>
        {state.step === 'preview' ? (
          <Button
            variant="primary"
            size="sm"
            isBusy={isImporting}
            busyLabel={SESSION_IMPORT_NAMES.importing}
            onClick={() => void confirm()}
          >
            {confirmLabel}
          </Button>
        ) : null}
      </FormActions>
    </Dialog>
  );
};
