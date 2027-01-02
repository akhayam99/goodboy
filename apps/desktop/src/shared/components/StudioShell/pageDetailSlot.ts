import type { StudioDrawerSpec } from './studioFrameContext';

type PageDetailSpec = StudioDrawerSpec & {
  readonly detailKind: string;
};

type PutParams = {
  readonly owner: object;
  readonly spec: PageDetailSpec | null;
};

type OwnerParams = Pick<PutParams, 'owner'>;

type ListenParams = {
  readonly listener: () => void;
};

type Held = {
  readonly owner: object;
  readonly spec: PageDetailSpec;
};

let held: Held | null = null;
const listeners = new Set<() => void>();

const tell = (): void => listeners.forEach((listener) => listener());

export const pageDetailSlot = {
  current: (): PageDetailSpec | null => held?.spec ?? null,
  put: ({ owner, spec }: PutParams): void => {
    if (spec !== null && spec.node != null) {
      held = { owner, spec };
      tell();
      return;
    }
    pageDetailSlot.leave({ owner });
  },
  leave: ({ owner }: OwnerParams): void => {
    if (held?.owner === owner) {
      held = null;
      tell();
    }
  },
  subscribe: ({ listener }: ListenParams): (() => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};
