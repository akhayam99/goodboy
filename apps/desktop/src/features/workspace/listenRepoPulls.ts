import { listenDataChanged } from '../../shared/lib/dataChanged';
import { useAppStore } from '../../store';

export const listenRepoPulls = (): Promise<() => void> =>
  listenDataChanged({
    onChange: ({ kind, projectId, pull }) => {
      if (kind !== 'repo-pull') {
        return;
      }
      void useAppStore.getState().followRepoPull({ projectId, pull });
    },
  });
