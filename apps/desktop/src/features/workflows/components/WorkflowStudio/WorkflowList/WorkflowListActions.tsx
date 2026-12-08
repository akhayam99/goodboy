import { useMemo, useState, type ReactNode } from 'react';
import { Plus, RotateCcw } from '@goodboy/ui/icons';
import { Button, ConfirmPopover, ICON_SIZE } from '@goodboy/ui';
import type { Workflow } from '@goodboy/types';
import { WorkflowListMenu } from '../../../../actions/WorkflowListMenu';
import { restorableBuiltins, type RestorableBuiltin } from '../../../builtinWorkflowState';
import type { ImportTriggerParams } from '../ImportPopover';

type ImportParams = {
  readonly renderTrigger: ((params: ImportTriggerParams) => ReactNode) | null;
};

type Props = {
  readonly workflows: ReadonlyArray<Workflow>;
  readonly removedBuiltinIds: ReadonlySet<string>;
  readonly isRestoring: boolean;
  readonly renderImport: (params: ImportParams) => ReactNode;
  readonly onNew: () => void;
  readonly onRestore: (slugs: ReadonlyArray<string>) => Promise<void>;
};

type RestoreParams = {
  readonly restorable: ReadonlyArray<RestorableBuiltin>;
};

const restoreDescription = ({ restorable }: RestoreParams): string => {
  const verb = restorable.length === 1 ? 'goes back to its' : 'go back to their';
  const names = new Intl.ListFormat('en', { type: 'conjunction' }).format(
    restorable.map(({ entry }) => entry.name),
  );
  return `${names} ${verb} original steps.`;
};

export const WorkflowListActions = ({
  workflows,
  removedBuiltinIds,
  isRestoring,
  renderImport,
  onNew,
  onRestore,
}: Props) => {
  const [isConfirmingRestore, setIsConfirmingRestore] = useState(false);
  const restorable = useMemo(
    () => restorableBuiltins({ workflows, removedIds: removedBuiltinIds }),
    [workflows, removedBuiltinIds],
  );
  const hasRestorable = restorable.length > 0;

  return (
    <div className="flex min-w-0 items-center gap-tight">
      <Button size="sm" onClick={onNew}>
        <Plus size={ICON_SIZE.row} aria-hidden />
        New workflow
      </Button>
      {hasRestorable ? (
        <ConfirmPopover
          role="alert"
          icon={<RotateCcw size={ICON_SIZE.row} aria-hidden />}
          title="Restore built-in workflows?"
          description={restoreDescription({ restorable })}
          confirmLabel={`Restore ${restorable.length}`}
          isBusy={isRestoring}
          isOpen={isConfirmingRestore}
          onConfirm={async () => {
            await onRestore(restorable.map(({ entry }) => entry.slug));
            setIsConfirmingRestore(false);
          }}
          onCancel={() => setIsConfirmingRestore(false)}
          trigger={() =>
            renderImport({
              renderTrigger: ({ onToggle }) => (
                <WorkflowListMenu
                  facts={{
                    canRestore: hasRestorable,
                    onImport: onToggle,
                    onRestore: () => setIsConfirmingRestore(true),
                  }}
                />
              ),
            })
          }
        />
      ) : (
        renderImport({ renderTrigger: null })
      )}
    </div>
  );
};
