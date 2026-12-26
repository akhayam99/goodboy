import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Button, FOCUS_RING, FormActions, KeyHint, cn } from '@goodboy/ui';
import { useFileDropTarget } from '../../hooks/useFileDropTarget';
import { formatCombo } from '../../keyboard/formatCombo';
import { isSubmitChord } from '../../keyboard/isSubmitChord';
import { shortcutGlyphs } from '../../keyboard/registry';
import { folderName } from '../../../store/slices/terminal/terminalOwner';
import { pluralize } from '../../utils/pluralize';
import { CHOOSE_FOLDER_COMBO } from './chooseFolderCombo';
import { CloneRepository } from './CloneRepository';
import { FoundCode } from './CodeSources/FoundCode';
import { WaysIn } from './CodeSources/WaysIn';
import { DropZone } from './DropZone';
import { FolderRows } from './FolderRows';
import { NameField } from './NameField';
import { PermissionLine } from './PermissionLine';
import { ReconnectNotice } from './ReconnectNotice';
import { ScratchFields } from './ScratchFields';
import type { NewWorkspace } from './useNewWorkspace';
import { workspaceActionOf } from './workspaceActionOf';

type Props = {
  readonly model: NewWorkspace;
  readonly label: string;
  readonly head?: ReactNode;
  readonly onBack?: (() => void) | null;
  readonly backLabel?: string;
  readonly error?: string | null;
};

type ChordParams = {
  readonly event: KeyboardEvent;
};

const isChooseChord = ({ event }: ChordParams): boolean =>
  event.code === 'KeyO' && (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey;

export const NewWorkspaceBody = ({
  model,
  label,
  head = null,
  onBack = null,
  backLabel = 'Back',
  error = null,
}: Props) => {
  const { mode, stage, draft, clone, code, isBusy, isReading, takeMarked } = model;
  const reasonId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const isAdding = mode === 'add';
  const isOpenStage = stage === 'folders' || stage === 'scratch';
  const { isDragging } = useFileDropTarget({
    targetRef: formRef,
    isEnabled: !isAdding && !isBusy,
    onDropPaths: ({ paths }) => {
      if (!isAdding) {
        void draft.drop({ paths });
      }
    },
  });
  const action = workspaceActionOf({ model });

  const submit = (): void => {
    if (isOpenStage) {
      void draft.create();
      return;
    }
    if (stage === 'found') {
      takeMarked();
    }
  };

  const pressKey = ({ event }: ChordParams): void => {
    if (isSubmitChord(event) && (isOpenStage || stage === 'found')) {
      event.preventDefault();
      submit();
      return;
    }
    if (isChooseChord({ event }) && !isOpenStage && !isBusy) {
      event.preventDefault();
      void draft.choose();
    }
  };

  const reason =
    stage === 'folders' && draft.block !== null && draft.folderCount > 0 ? draft.block : null;
  const shownError = draft.error ?? error;
  const leading =
    stage === 'folders'
      ? pluralize(draft.folderCount, 'folder')
      : stage === 'found'
        ? code.line
        : null;
  const hasActions =
    action !== null || onBack !== null || shownError !== null || stage === 'folders';

  const hasPermissionLine = !draft.hasTarget && stage !== 'looking' && stage !== 'drop';

  return (
    <form
      ref={formRef}
      aria-label={label}
      data-drop-composer={isAdding ? undefined : ''}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      onKeyDown={(event) => pressKey({ event })}
      className={cn(
        'flex w-full min-w-0 flex-col gap-default rounded-lg text-left',
        isDragging && 'ring-2 ring-primary',
      )}
    >
      {head}

      {stage === 'drop' ? (
        <DropZone
          readingName={draft.readingPath === null ? null : folderName({ path: draft.readingPath })}
          isBusy={isBusy}
          onChoose={() => void draft.choose()}
          onDrop={({ paths }) => void draft.drop({ paths })}
        />
      ) : null}

      {stage === 'found' ? <FoundCode model={model} /> : null}

      {stage === 'nothing-found' ? <WaysIn model={model} /> : null}

      {stage === 'cloning' ? (
        <CloneRepository clone={clone} isBusy={isReading || draft.isCreating} />
      ) : null}

      {stage === 'scratch' ? (
        <div className="flex flex-col gap-default">
          <ScratchFields scratch={draft.scratch} isBusy={isBusy} />
          <p className="text-meta text-faint-foreground">
            Have a folder already?{' '}
            <button
              type="button"
              disabled={isBusy}
              onClick={draft.backToEmpty}
              className={cn('text-primary underline-offset-2 hover:underline', FOCUS_RING)}
            >
              Choose a folder
            </button>
          </p>
        </div>
      ) : null}

      {stage === 'folders' ? (
        <div className="flex flex-col gap-default">
          {draft.hasTarget ? null : (
            <NameField
              workspaceId={draft.workspaceId}
              name={draft.name}
              sourceName={draft.sourceName}
              isBusy={isBusy}
              onNameChange={draft.setName}
            />
          )}
          {draft.reconnectOffer === null ? null : (
            <ReconnectNotice
              offer={draft.reconnectOffer}
              isBusy={isBusy}
              onReconnect={() => void draft.reconnect()}
              onDismiss={draft.dismissReconnect}
            />
          )}
          <FolderRows
            draft={draft}
            home={draft.scratch.home}
            destinationName={draft.name}
            isBusy={isBusy}
          />
        </div>
      ) : null}

      {hasPermissionLine ? (
        <PermissionLine draft={draft} canChange={mode === 'new'} isBusy={isBusy} />
      ) : null}

      {hasActions ? (
        <FormActions
          leading={
            leading === null ? null : (
              <span className="text-meta text-faint-foreground">{leading}</span>
            )
          }
          error={shownError}
          reason={reason}
          reasonId={reasonId}
        >
          {onBack === null ? null : (
            <Button variant="quiet" size="md" disabled={draft.isCreating} onClick={onBack}>
              {backLabel}
            </Button>
          )}
          {action === null ? null : (
            <Button
              type={action.kind === 'submit' ? 'submit' : 'button'}
              size="md"
              disabled={action.isDisabled}
              isBusy={isReading || draft.isCreating}
              busyLabel={action.busyLabel}
              aria-describedby={reason === null ? undefined : reasonId}
              {...(action.kind === 'choose' && { onClick: () => void draft.choose() })}
              data-demo-anchor="setup-use"
              data-launch-primary=""
            >
              {action.label}
              <KeyHint
                keys={
                  action.kind === 'choose'
                    ? formatCombo({ combo: CHOOSE_FOLDER_COMBO })
                    : shortcutGlyphs(stage === 'found' ? 'composer.send' : 'composer.submit')
                }
                isOnTone
              />
            </Button>
          )}
        </FormActions>
      ) : null}
    </form>
  );
};
