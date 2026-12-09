import { useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import type { DiskParams } from '../../sessionGroupsOf';

const DISK_EVERY_MS = 5 * 60_000;

type Params = {
  readonly paths: ReadonlyArray<string>;
};

export type MonitorDisk = {
  readonly diskOf: (params: DiskParams) => number | null;
};

export const useMonitorDisk = ({ paths }: Params): MonitorDisk => {
  const refreshMonitorDisk = useAppStore((state) => state.refreshMonitorDisk);
  const bytes = useAppStore(
    useShallow((state) => paths.map((path) => state.monitorDisk[path]?.bytes ?? null)),
  );
  const pathsKey = paths.join('\n');

  useEffect(() => {
    const watched = pathsKey === '' ? [] : pathsKey.split('\n');
    void refreshMonitorDisk({ paths: watched });
    const timer = window.setInterval(
      () => void refreshMonitorDisk({ paths: watched }),
      DISK_EVERY_MS,
    );
    return () => window.clearInterval(timer);
  }, [pathsKey, refreshMonitorDisk]);

  return useMemo(() => {
    const byPath = new Map(paths.map((path, index) => [path, bytes[index] ?? null]));
    return { diskOf: ({ path }) => byPath.get(path) ?? null };
  }, [paths, bytes]);
};
