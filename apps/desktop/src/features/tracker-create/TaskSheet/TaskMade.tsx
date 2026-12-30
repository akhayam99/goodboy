import { Button, Notice } from '@goodboy/ui';
import { requestOpenLink } from '../../../shared/lib/requestOpenLink';
import type { CreatedTask, TaskShareParams } from '../trackerCreateTypes';

type Props = {
  readonly task: CreatedTask;
  readonly onClose: () => void;
  readonly onShare: ((params: TaskShareParams) => void) | null;
};

export const TaskMade = ({ task, onClose, onShare }: Props) => (
  <div className="flex w-full min-w-0 flex-col gap-default">
    <Notice
      tone="success"
      placement="inline"
      role="status"
      title={`${task.key} is created`}
      body={task.isPersonLost === true ? 'Nobody was assigned.' : null}
      actions={
        <Button variant="secondary" size="sm" onClick={() => requestOpenLink({ url: task.url })}>
          {`Open ${task.key}`}
        </Button>
      }
    />
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
      {onShare === null ? null : (
        <Button
          variant="ghost"
          className="min-w-0 max-w-full"
          onClick={() => onShare({ text: `${task.key} ${task.url}` })}
        >
          <span className="min-w-0 truncate">Share it in the thread</span>
        </Button>
      )}
      <Button variant="secondary" autoFocus onClick={onClose}>
        Done
      </Button>
    </div>
  </div>
);
