import { useMemo, useRef } from 'react';
import { RotateCcw } from '@goodboy/ui/icons';
import type { WorkflowRunHistoryRow } from '@goodboy/db';
import { Button, EmptyState, ICON_SIZE, ListGrid } from '@goodboy/ui';
import type { Workflow } from '@goodboy/types';
import { useRowFocusKeys } from '../../../../../shared/hooks/useRowFocusKeys';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../../shared/utils/names';
import { builtinWorkflowState, restorableBuiltins } from '../../../builtinWorkflowState';
import { workflowRunsOf } from '../../../workflowRunsOf';
import { WorkflowListRow } from './WorkflowListRow';
import { WORKFLOW_LIST_COLUMNS } from './workflowListColumns';

type Props = {
  readonly workflows: ReadonlyArray<Workflow>;
  readonly removedBuiltinIds: ReadonlySet<string>;
  readonly isRestoring: boolean;
  readonly runs: ReadonlyArray<WorkflowRunHistoryRow> | null;
  readonly isHistoryFailed?: boolean;
  readonly onOpen: (workflow: Workflow) => void;
  readonly onShowRuns: (workflow: Workflow) => void;
  readonly onStart: (workflow: Workflow) => void;
  readonly onDuplicate: (workflow: Workflow) => void;
  readonly onDelete: (workflow: Workflow) => Promise<void>;
  readonly onRestore: (slugs: ReadonlyArray<string>) => Promise<void>;
};

const WORKFLOW_ROW = '[data-list-grid-row]';

export const WorkflowList = ({
  workflows,
  removedBuiltinIds,
  isRestoring,
  runs,
  isHistoryFailed = false,
  onOpen,
  onShowRuns,
  onStart,
  onDuplicate,
  onDelete,
  onRestore,
}: Props) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useRowFocusKeys({ containerRef: rootRef, rowSelector: WORKFLOW_ROW });
  const restorable = useMemo(
    () => restorableBuiltins({ workflows, removedIds: removedBuiltinIds }),
    [workflows, removedBuiltinIds],
  );
  const hasRestorable = restorable.length > 0;

  return (
    <div ref={rootRef} className="flex min-w-0 flex-col">
      {workflows.length === 0 ? (
        <EmptyState
          size="section"
          icon={CONCEPT_ICONS.workflows}
          tone={CONCEPT_TONE.workflows}
          title="No workflows yet"
          description="Chain several agents in one session."
          action={
            hasRestorable ? (
              <Button
                size="sm"
                variant="secondary"
                isBusy={isRestoring}
                onClick={() => void onRestore(restorable.map(({ entry }) => entry.slug))}
              >
                <RotateCcw size={ICON_SIZE.row} aria-hidden />
                {NAMES.restoreBuiltInWorkflows}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ListGrid label="Workflows" columns={WORKFLOW_LIST_COLUMNS}>
          {workflows.map((workflow) => (
            <WorkflowListRow
              key={workflow.id}
              workflow={workflow}
              builtin={builtinWorkflowState({ workflow })}
              runs={runs === null ? null : workflowRunsOf({ runs, workflowId: workflow.id })}
              isHistoryFailed={isHistoryFailed}
              onOpen={() => onOpen(workflow)}
              onShowRuns={() => onShowRuns(workflow)}
              onStart={() => onStart(workflow)}
              onDuplicate={() => onDuplicate(workflow)}
              onDelete={workflow.origin === 'library' ? null : () => onDelete(workflow)}
            />
          ))}
        </ListGrid>
      )}
    </div>
  );
};
