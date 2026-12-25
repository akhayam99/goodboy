import { Button, Tooltip } from '@goodboy/ui';
import type { SessionExternalTask, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { distinctTasks } from '../../../../shared/utils/distinctTasks';
import { ObjectMenuArea } from '../../../actions/ObjectMenuArea';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { taskKeyOf } from '../../../actions/kinds/task';
import type { ObjectTarget } from '../../../actions/types';
import { openLens } from '../../openLens';

type Props = {
  readonly sessionId: SessionId;
};

type OriginParams = {
  readonly tasks: ReadonlyArray<SessionExternalTask>;
};

type TaskParams = {
  readonly task: SessionExternalTask;
};

const isSessionScoped = ({ task }: TaskParams): boolean => task.scope !== 'branch';

const originTaskOf = ({ tasks }: OriginParams): SessionExternalTask | null =>
  tasks.find((task) => isSessionScoped({ task }) && task.relation === 'part-of') ??
  tasks.find((task) => isSessionScoped({ task })) ??
  tasks[0] ??
  null;

export const OverviewTicket = ({ sessionId }: Props) => {
  const rows = useAppStore((state) => state.sessionExternalTasks[sessionId] ?? EMPTY_ARRAY);
  const openExternalTaskLens = useAppStore((state) => state.openExternalTaskLens);
  const tasks = distinctTasks({ tasks: rows });
  const origin = originTaskOf({ tasks: rows });
  if (origin === null) {
    return null;
  }
  const target = {
    kind: 'task',
    sessionId,
    provider: origin.provider,
    externalId: origin.externalId,
    projectId: origin.projectId ?? null,
    branch: null,
  } satisfies ObjectTarget;
  const moreCount = tasks.length - 1;
  const openLabel =
    origin.provider === 'sentry'
      ? `Open ${origin.identifier} in Tasks`
      : `Open ${origin.identifier}`;
  const moreLabel = `Open all ${tasks.length} linked tasks`;

  return (
    <span data-overview-ticket="" className="flex shrink-0 items-center gap-1">
      <ObjectMenuArea target={target} anchorKey={`overview:${taskKeyOf(target)}`}>
        <Tooltip content={origin.title}>
          <Button
            variant="quiet"
            size="xs"
            isFlush
            intent={actionIntentOf({ verb: openLabel })}
            aria-label={`${openLabel}, ${origin.title}`}
            onClick={() => openExternalTaskLens(sessionId, origin)}
            className="h-5 font-normal"
          >
            {origin.identifier}
          </Button>
        </Tooltip>
      </ObjectMenuArea>
      {moreCount > 0 ? (
        <Tooltip content={moreLabel}>
          <Button
            variant="quiet"
            size="xs"
            isFlush
            intent={actionIntentOf({ verb: moreLabel })}
            aria-label={moreLabel}
            onClick={() => openLens({ sessionId, lens: 'context' })}
            className="h-5 font-normal tabular-nums"
          >
            {`+${moreCount}`}
          </Button>
        </Tooltip>
      ) : null}
      <span aria-hidden>·</span>
    </span>
  );
};
