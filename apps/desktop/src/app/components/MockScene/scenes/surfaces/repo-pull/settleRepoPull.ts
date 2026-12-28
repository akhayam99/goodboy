import type { BaseDivergence, ProjectId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';

export const settleRepoPull = (): void => {
  const { projects, repoDivergence: reports } = useAppStore.getState();
  const repoDivergence: Record<ProjectId, BaseDivergence> = {};
  for (const { id } of projects) {
    const report = reports[id];
    if (report !== undefined) {
      repoDivergence[id] = { ...report, state: 'up-to-date', behind: 0 };
    }
  }
  useAppStore.setState({ repoDivergence, repoPull: {} });
};
