import { Band, Button } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useSavedSteps } from '../../hooks/useSavedSteps';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly onOpen: () => void;
};

export const SavedStepsBand = ({ workspaceId, onOpen }: Props) => {
  const groups = useSavedSteps({ workspaceId });
  const count = groups.workspace.length;
  return (
    <Band inset="content" label="Saved steps" ariaLabel="Saved steps" headingLevel={2}>
      <div className="flex min-w-0 items-center justify-between gap-default">
        <div className="flex min-w-0 flex-col gap-tight">
          {count === 0 ? null : (
            <p className="min-w-0 text-ui text-foreground">
              {count === 1 ? '1 saved step' : `${count} saved steps`}
            </p>
          )}
          <p className="min-w-0 text-ui text-muted-foreground">
            Steps you kept to reuse in a workflow.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onOpen}>
          Open saved steps
        </Button>
      </div>
    </Band>
  );
};
