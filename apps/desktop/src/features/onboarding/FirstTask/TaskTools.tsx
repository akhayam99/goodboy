import { Button } from '@goodboy/ui';
import { integrationLabel } from '../../../shared/utils/integrationLabel';
import { TASK_TOOLS, type TaskTool } from './taskToolList';

type PickParams = {
  readonly tool: TaskTool;
};

type Props = {
  readonly connected: Readonly<Record<TaskTool, boolean>>;
  readonly isLocked: boolean;
  readonly onPick: (params: PickParams) => void;
};

export const TaskTools = ({ connected, isLocked, onPick }: Props) => {
  const missing = TASK_TOOLS.filter((tool) => !connected[tool]);
  if (missing.length === 0) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1">
      <span className="text-meta text-faint-foreground">Your tasks live somewhere else?</span>
      {missing.map((tool) => {
        const label = integrationLabel({ provider: tool });
        return (
          <Button
            key={tool}
            size="xs"
            variant="quiet"
            disabled={isLocked}
            aria-label={`Connect ${label}`}
            onClick={() => onPick({ tool })}
          >
            {label}
          </Button>
        );
      })}
    </div>
  );
};
