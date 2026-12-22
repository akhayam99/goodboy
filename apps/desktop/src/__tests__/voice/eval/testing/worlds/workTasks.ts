import type { SessionExternalTask, SessionId } from '@goodboy/types';
import type { WorldBuilder, WorldParams } from './caseWorld';
import { workCaseWorld } from './workCaseWorld';
import { workDayAt } from './workDayAt';
import { workMountsOf } from './workMountsOf';

type TaskParams = {
  readonly sessionId: SessionId;
  readonly identifier: string;
  readonly title: string;
};

const taskOf = ({ sessionId, identifier, title }: TaskParams): SessionExternalTask => ({
  sessionId,
  provider: 'linear',
  externalId: identifier.toLowerCase(),
  identifier,
  url: `https://linear.app/northwind/issue/${identifier}`,
  title,
  createdAt: workDayAt({ day: 15 }),
});

type RowsParams = {
  readonly fx: WorldParams['fx'];
  readonly commandId: string;
};

const sessionRowsOf = ({ fx, commandId }: RowsParams): ReadonlyArray<SessionExternalTask> => {
  const webhooks = taskOf({
    sessionId: fx.s2.id,
    identifier: 'HAR-42',
    title: 'Retry webhooks without double credit',
  });
  if (commandId === 'task.takeOff') {
    return [
      { ...webhooks, scope: 'branch', branch: 'nw/webhook-retry', projectId: fx.payments.id },
    ];
  }
  const card = taskOf({
    sessionId: fx.s2.id,
    identifier: 'NW-42',
    title: 'New appointments card',
  });
  return [webhooks, card];
};

export const workTasks: WorldBuilder = ({ fx, commandId }) => {
  if (commandId !== 'task.moveTo' && commandId !== 'task.takeOff') {
    return null;
  }
  return workCaseWorld({
    state: {
      sessionProjectMounts: workMountsOf({ fx }),
      sessionExternalTasks: {
        [fx.s2.id]: sessionRowsOf({ fx, commandId }),
        [fx.s1.id]: [
          taskOf({
            sessionId: fx.s1.id,
            identifier: 'NW-43',
            title: 'Export payouts to Cascadia',
          }),
        ],
      },
    },
  });
};
