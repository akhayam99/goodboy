import { Button } from '@goodboy/ui';
import { openIntegration } from '../../integrations/openIntegration';
import type { CreatedTask, TaskSourceKind } from '../trackerCreateTypes';
import { TaskKnown } from './TaskKnown';

type Props = {
  readonly known: ReadonlyArray<CreatedTask>;
  readonly kind: TaskSourceKind;
  readonly onClose: () => void;
};

export const TaskNoHost = ({ known, kind, onClose }: Props) => (
  <div className="flex w-full min-w-0 flex-col gap-default">
    <TaskKnown known={known} kind={kind} />
    <p className="text-body text-foreground">
      Connect Linear, Jira, GitLab or GitHub to create a task.
    </p>
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
      <Button variant="ghost" onClick={onClose}>
        Cancel
      </Button>
      <Button variant="primary" onClick={() => openIntegration({})}>
        Open connections
      </Button>
    </div>
  </div>
);
