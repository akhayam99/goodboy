import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly fingerprint: string;
  readonly isIncluded: boolean;
};

export const setBackupFindingIncluded =
  ({ set, get }: SliceDeps) =>
  ({ fingerprint, isIncluded }: Params): void => {
    const current = get().backupExportLeaveOut;
    set({
      backupExportLeaveOut: isIncluded
        ? current.filter((value) => value !== fingerprint)
        : current.includes(fingerprint)
          ? current
          : [...current, fingerprint],
    });
  };
