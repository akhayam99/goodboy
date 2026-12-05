import type { LedgerRow, MonitorSnapshot } from '@goodboy/core/monitoring';

type Held = {
  readonly snapshot: MonitorSnapshot | null;
  readonly ledger: ReadonlyArray<LedgerRow>;
};

type Params = {
  readonly held: Held;
  readonly next: Held;
};

const dataOf = ({ snapshot, ledger }: Held): string =>
  JSON.stringify([
    snapshot?.listeners ?? null,
    snapshot?.processes ?? null,
    snapshot?.isPlatformSupported ?? null,
    ledger,
  ]);

export const isMonitorDataSame = ({ held, next }: Params): boolean =>
  held.snapshot !== null && dataOf(held) === dataOf(next);
