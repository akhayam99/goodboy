import type { PointerEvent } from 'react';
import { Unlink } from '@goodboy/ui/icons';
import { IconButton, SelectableRow, TruncatedText } from '@goodboy/ui';
import type { SessionExternalTask, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { IntegrationGlyph } from '../../../../../shared/components/IntegrationGlyph';
import { RecordState } from '../../../../../shared/components/StudioDetail/RecordState';
import { NAMES } from '../../../../../shared/utils/names';
import { taskPlacementLabel } from '../../../../../shared/utils/taskPlacementLabel';
import { ObjectMenuArea } from '../../../../actions/ObjectMenuArea';
import { taskKeyOf } from '../../../../actions/kinds/task';
import type { ObjectTarget } from '../../../../actions/types';
import type { InboxRecord } from '../../../../inbox/types';
import { LINKED_ROW } from '../linkedRow';
import { LinkedKey } from '../LinkedKey';

type PressParams = {
  readonly event: PointerEvent<HTMLElement>;
  readonly task: SessionExternalTask;
};

export type LinkedTaskRowProps = {
  readonly sessionId: SessionId;
  readonly task: SessionExternalTask;
  readonly branches: ReadonlyArray<string>;
  readonly record: InboxRecord | null;
  readonly isUnlinking: boolean;
  readonly onOpened: () => void;
  readonly onUnlink: () => void;
  readonly onPress: (params: PressParams) => void;
};

export const LinkedTaskRow = ({
  sessionId,
  task,
  branches,
  record,
  isUnlinking,
  onOpened,
  onUnlink,
  onPress,
}: LinkedTaskRowProps) => {
  const openExternalTaskLens = useAppStore((state) => state.openExternalTaskLens);
  const target = {
    kind: 'task',
    sessionId,
    provider: task.provider,
    externalId: task.externalId,
    projectId: task.projectId ?? null,
    branch: task.scope === 'branch' ? (task.branch ?? null) : null,
  } satisfies ObjectTarget;
  const placement = branches.length === 0 ? null : taskPlacementLabel({ branches });
  const openLabel =
    task.provider === 'sentry' ? `Open ${task.identifier} in Tasks` : `Open ${task.identifier}`;
  const label = [
    placement === null ? openLabel : `${openLabel} ${placement.replace('On ', 'on ')}`,
    ...(record === null ? [] : [record.stateLabel]),
  ].join(', ');

  return (
    <ObjectMenuArea target={target} anchorKey={`linked:${taskKeyOf(target)}`}>
      <div
        data-linked-task={task.identifier}
        onPointerDown={(event) => onPress({ event, task })}
        className="group/row relative flex min-w-0 items-center"
      >
        <SelectableRow
          selected={false}
          ariaLabel={label}
          {...(placement !== null && { title: placement })}
          onClick={() => {
            openExternalTaskLens(sessionId, task);
            onOpened();
          }}
          className={LINKED_ROW}
        >
          <IntegrationGlyph provider={task.provider} size="xs" className="shrink-0" />
          <LinkedKey identifier={task.identifier} />
          <TruncatedText className="min-w-0 flex-1 text-foreground">{task.title}</TruncatedText>
          {record === null ? null : (
            <RecordState
              category={record.state}
              label={record.stateLabel}
              className="max-w-32 shrink-0 text-meta text-muted-foreground group-focus-within/row:invisible group-hover/row:invisible"
            />
          )}
        </SelectableRow>
        <span className="row-actions absolute inset-y-0 right-2 my-auto flex items-center">
          <IconButton
            icon={Unlink}
            size="xs"
            variant="ghost"
            label={`${NAMES.unlink} ${task.identifier}`}
            tooltip={NAMES.unlink}
            busy={isUnlinking}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={onUnlink}
          />
        </span>
      </div>
    </ObjectMenuArea>
  );
};
