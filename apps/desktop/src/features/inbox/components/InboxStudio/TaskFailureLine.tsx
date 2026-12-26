import { useState } from 'react';
import { Button, Notice } from '@goodboy/ui';
import { ToolDoor } from '../../../connect/ToolDoor';
import type { TaskLine } from './taskLine';

type Props = {
  readonly line: TaskLine;
};

export const TaskFailureLine = ({ line }: Props) => {
  const { failure, door, onAction } = line;
  const [isOpen, setIsOpen] = useState(false);
  const again = () => {
    setIsOpen(false);
    onAction();
  };

  return (
    <li data-task-failure={line.key} className="col-span-full grid grid-cols-subgrid">
      <div className="col-start-2 col-end-[-2] min-w-0">
        {isOpen && door !== undefined ? (
          <ToolDoor
            workspaceId={door.workspaceId}
            tool={door.tool}
            onDone={again}
            onClose={again}
          />
        ) : (
          <Notice
            tone="warning"
            placement="inline"
            role="status"
            title={failure.title}
            detail={failure.detail}
            actions={
              <Button
                variant="secondary"
                size="xs"
                onClick={door === undefined ? onAction : () => setIsOpen(true)}
              >
                {failure.isRefused ? 'Reconnect' : 'Retry'}
              </Button>
            }
          />
        )}
      </div>
    </li>
  );
};
