import type { TerminalInstance } from './terminalInstance';

type AcquireParams = {
  readonly terminalId: string;
  readonly isKeptAlive: boolean;
  readonly create: () => TerminalInstance;
};

type ReleaseParams = {
  readonly instance: TerminalInstance;
  readonly isKeptAlive: boolean;
};

type IdParams = {
  readonly terminalId: string;
};

type SweepParams = {
  readonly liveIds: ReadonlySet<string>;
};

const instances = new Map<string, TerminalInstance>();

const acquire = ({ terminalId, isKeptAlive, create }: AcquireParams): TerminalInstance => {
  if (!isKeptAlive) {
    return create();
  }
  const kept = instances.get(terminalId);
  if (kept !== undefined) {
    return kept;
  }
  const fresh = create();
  instances.set(terminalId, fresh);
  return fresh;
};

const releaseInstance = ({ instance, isKeptAlive }: ReleaseParams): void => {
  if (!isKeptAlive) {
    instance.dispose();
  }
};

const dispose = ({ terminalId }: IdParams): void => {
  instances.get(terminalId)?.dispose();
  instances.delete(terminalId);
};

const sweep = ({ liveIds }: SweepParams): void => {
  for (const terminalId of [...instances.keys()]) {
    if (!liveIds.has(terminalId)) {
      dispose({ terminalId });
    }
  }
};

const disposeAll = (): void => {
  for (const terminalId of [...instances.keys()]) {
    dispose({ terminalId });
  }
};

const cachedCount = (): number => instances.size;

export const terminalInstanceCache = {
  acquire,
  release: releaseInstance,
  dispose,
  sweep,
  disposeAll,
  sizeOf: cachedCount,
};
