import { leadNotesOf } from '@goodboy/core/context';
import type { SessionId } from '@goodboy/types';
import { noteVoicesOf } from '../../store/runtime/outsideText/noteVoicesOf';
import type { LeadStartPorts } from './leadStartPorts';

const CARRIED_INTRO =
  'Carried over from the earlier conversation. Its goal is set aside; what it decided and what binds the work still holds:';

type Params = Readonly<{
  sessionId: SessionId;
  goal: string;
  ports: LeadStartPorts;
}>;

export type StartedLead = Readonly<{
  sessionId: SessionId;
  isNew: boolean;
}>;

const made = new Map<string, SessionId>();
const pending = new Map<string, Promise<StartedLead>>();

const startOf = async ({ sessionId, goal, ports }: Params): Promise<StartedLead> => {
  const task = ports.taskOf({ sessionId });
  if (task === null) {
    throw new Error('This task is no longer here');
  }
  const notes = leadNotesOf({
    slots: task.slots,
    isGoalShown: false,
    voices: noteVoicesOf({ slots: task.slots, decisions: task.decisions }),
  }).text;
  const carry = await ports.carryOf({ sessionId });
  const createdId = await ports.createTask({
    workspaceId: task.workspaceId,
    goal,
    projectIds: task.projectIds,
  });
  try {
    await ports.startLead({
      sessionId: createdId,
      ask: goal,
      carried: `${CARRIED_INTRO}\n\n${notes}`,
      carry,
    });
  } catch (error) {
    await ports.discardTask({ sessionId: createdId });
    ports.openTask({ sessionId });
    throw error;
  }
  return { sessionId: createdId, isNew: true };
};

export const startLeadFromNotes = ({ sessionId, goal, ports }: Params): Promise<StartedLead> => {
  const key = `${sessionId}\n${goal}`;
  const existing = made.get(key);
  if (existing !== undefined && ports.taskOf({ sessionId: existing }) !== null) {
    ports.openTask({ sessionId: existing });
    return Promise.resolve({ sessionId: existing, isNew: false });
  }
  made.delete(key);
  const inFlight = pending.get(key);
  if (inFlight !== undefined) {
    return inFlight;
  }
  const run = startOf({ sessionId, goal, ports }).then((started) => {
    made.set(key, started.sessionId);
    return started;
  });
  pending.set(key, run);
  return run.finally(() => pending.delete(key));
};
