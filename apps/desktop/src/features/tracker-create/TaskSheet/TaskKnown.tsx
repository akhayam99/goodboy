import { Button, Notice } from '@goodboy/ui';
import { requestOpenLink } from '../../../shared/lib/requestOpenLink';
import { TASK_SOURCE_NOUN } from '../TASK_SOURCE_NOUN';
import type { CreatedTask, TaskSourceKind } from '../trackerCreateTypes';

type Props = {
  readonly known: ReadonlyArray<CreatedTask>;
  readonly kind: TaskSourceKind;
};

export const TaskKnown = ({ known, kind }: Props) => {
  if (known.length === 0) {
    return null;
  }
  return (
    <Notice
      tone="info"
      placement="inline"
      role="status"
      title={`This ${TASK_SOURCE_NOUN[kind]} already has a task`}
      actions={known.map((task) => (
        <Button
          key={task.url}
          variant="secondary"
          size="sm"
          onClick={() => requestOpenLink({ url: task.url })}
        >
          {`Open ${task.key}`}
        </Button>
      ))}
    />
  );
};
