import { Button, Tooltip } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { ObjectMenuArea } from '../../../actions/ObjectMenuArea';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { taskKeyOf } from '../../../actions/kinds/task';
import type { ObjectTarget } from '../../../actions/types';
import { openGithubIssue } from '../../openGithubIssue';
import type { LinkedOrigin } from './originOf';

type Props = {
  readonly sessionId: SessionId;
  readonly origin: LinkedOrigin;
};

export const OriginButton = ({ sessionId, origin }: Props) => {
  const openExternalTaskLens = useAppStore((state) => state.openExternalTaskLens);
  if (origin.kind === 'issue') {
    const { number, title, url } = origin.issue;
    const label = `Open issue #${number}`;
    return (
      <ObjectMenuArea target={{ kind: 'link', href: url }} anchorKey={`overview:issue:${url}`}>
        <Tooltip content={title ?? label}>
          <Button
            variant="quiet"
            size="xs"
            isFlush
            intent={actionIntentOf({ verb: label })}
            aria-label={title === undefined ? label : `${label}, ${title}`}
            onClick={() => openGithubIssue({ sessionId, issueNumber: number })}
            className="font-normal"
          >
            {`#${number}`}
          </Button>
        </Tooltip>
      </ObjectMenuArea>
    );
  }
  const { task } = origin;
  const target = {
    kind: 'task',
    sessionId,
    provider: task.provider,
    externalId: task.externalId,
    projectId: task.projectId ?? null,
    branch: null,
  } satisfies ObjectTarget;
  const label =
    task.provider === 'sentry' ? `Open ${task.identifier} in Tasks` : `Open ${task.identifier}`;
  return (
    <ObjectMenuArea target={target} anchorKey={`overview:${taskKeyOf(target)}`}>
      <Tooltip content={task.title}>
        <Button
          variant="quiet"
          size="xs"
          isFlush
          intent={actionIntentOf({ verb: label })}
          aria-label={`${label}, ${task.title}`}
          onClick={() => openExternalTaskLens(sessionId, task)}
          className="font-normal"
        >
          {task.identifier}
        </Button>
      </Tooltip>
    </ObjectMenuArea>
  );
};
