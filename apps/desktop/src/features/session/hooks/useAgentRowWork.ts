import type { WorkTime } from '../../workTreeModel/workTime';
import type { AgentRowRouting } from '../timeline/agentRowRouting';

export type AgentRowWork = {
  readonly routing: AgentRowRouting;
  readonly time: WorkTime | null | undefined;
};
