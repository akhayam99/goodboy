import type { DiskUsage } from '@goodboy/core/monitoring';
import { formatError } from '@goodboy/ui';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import type { SliceDeps } from '../../slice-types';

const LATEST_KEY = 'monitor-disk';

type DiskParams = {
  readonly paths: ReadonlyArray<string>;
};

export const createMonitorDisk = ({ set }: SliceDeps) => {
  const latest = createLatestOnly();

  return {
    refreshMonitorDisk: async ({ paths }: DiskParams): Promise<void> => {
      if (paths.length === 0) {
        return;
      }
      try {
        await latest.run({
          key: LATEST_KEY,
          request: async () => ({
            usages: await invokeCommand<ReadonlyArray<DiskUsage> | null>('monitor_disk', {
              paths,
            }),
          }),
          apply: ({ usages }) => {
            if (usages === null) {
              return;
            }
            set((state) => ({
              monitorDisk: {
                ...state.monitorDisk,
                ...Object.fromEntries(usages.map((usage) => [usage.path, usage])),
              },
              monitorDiskError: null,
            }));
          },
        });
      } catch (error) {
        set({ monitorDiskError: formatError(error) });
      }
    },
  };
};
